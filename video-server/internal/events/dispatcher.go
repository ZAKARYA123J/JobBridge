package events

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jobbridge/video-server/internal/metrics"
	"github.com/jobbridge/video-server/internal/signature"
)

// DispatcherOptions configures the Laravel webhook dispatcher.
type DispatcherOptions struct {
	BaseURL    string
	Secret     string
	Timeout    time.Duration
	Workers    int
	QueueSize  int
	MaxRetries int
	Logger     *slog.Logger
	Metrics    *metrics.Metrics
	Client     *http.Client
}

// Dispatcher asynchronously delivers signed lifecycle webhooks to Laravel.
type Dispatcher struct {
	endpoint   string
	path       string
	secret     string
	client     *http.Client
	queue      chan Event
	workers    int
	maxRetries int
	logger     *slog.Logger
	metrics    *metrics.Metrics
	mu         sync.RWMutex
	closed     bool
	wg         sync.WaitGroup
}

// NewDispatcher creates and starts a webhook dispatcher. When BaseURL or Secret
// is empty the dispatcher is a no-op so local signaling still works.
func NewDispatcher(options DispatcherOptions) *Dispatcher {
	if options.Logger == nil {
		options.Logger = slog.Default()
	}
	if options.Metrics == nil {
		options.Metrics = &metrics.Metrics{}
	}
	if options.Timeout <= 0 {
		options.Timeout = 5 * time.Second
	}
	if options.Workers <= 0 {
		options.Workers = 2
	}
	if options.QueueSize <= 0 {
		options.QueueSize = 256
	}
	if options.MaxRetries <= 0 {
		options.MaxRetries = 3
	}
	client := options.Client
	if client == nil {
		client = &http.Client{Timeout: options.Timeout}
	}

	dispatcher := &Dispatcher{
		secret:     options.Secret,
		client:     client,
		queue:      make(chan Event, options.QueueSize),
		workers:    options.Workers,
		maxRetries: options.MaxRetries,
		logger:     options.Logger,
		metrics:    options.Metrics,
	}
	if strings.TrimSpace(options.BaseURL) != "" && strings.TrimSpace(options.Secret) != "" {
		fullURL := strings.TrimRight(options.BaseURL, "/") + "/api/internal/video-events"
		parsed, err := url.Parse(fullURL)
		if err == nil {
			dispatcher.endpoint = fullURL
			dispatcher.path = parsed.Path
		}
	}
	if dispatcher.endpoint != "" {
		for i := 0; i < dispatcher.workers; i++ {
			dispatcher.wg.Add(1)
			go dispatcher.worker()
		}
	}

	return dispatcher
}

// Enabled reports whether Laravel webhooks are configured.
func (d *Dispatcher) Enabled() bool {
	return d.endpoint != "" && d.secret != ""
}

// Publish enqueues an event without blocking signaling.
func (d *Dispatcher) Publish(event Event) {
	if !d.Enabled() {
		return
	}
	if event.EventID == "" {
		event.EventID = fmt.Sprintf("%d", time.Now().UnixNano())
	}
	if event.OccurredAt.IsZero() {
		event.OccurredAt = time.Now().UTC()
	}

	d.mu.RLock()
	defer d.mu.RUnlock()
	if d.closed {
		return
	}
	select {
	case d.queue <- event:
	default:
		d.logger.Warn("webhook queue is full; dropping event", "event_id", event.EventID, "type", event.Type)
	}
}

func (d *Dispatcher) worker() {
	defer d.wg.Done()
	for event := range d.queue {
		if err := d.deliverWithRetry(context.Background(), event); err != nil {
			d.metrics.WebhooksFailed.Add(1)
			d.logger.Warn("webhook delivery failed", "event_id", event.EventID, "type", event.Type, "error", err)
		}
	}
}

func (d *Dispatcher) deliverWithRetry(ctx context.Context, event Event) error {
	var lastErr error
	for attempt := 0; attempt <= d.maxRetries; attempt++ {
		if attempt > 0 {
			d.metrics.WebhookRetries.Add(1)
			delay := time.Duration(1<<uint(attempt-1)) * 500 * time.Millisecond
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-time.After(delay):
			}
		}
		if err := d.deliver(ctx, event); err != nil {
			lastErr = err
			continue
		}
		d.metrics.WebhooksSent.Add(1)

		return nil
	}

	return lastErr
}

func (d *Dispatcher) deliver(ctx context.Context, event Event) error {
	body, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("marshal event: %w", err)
	}
	ctx, cancel := context.WithTimeout(ctx, d.client.Timeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, d.endpoint, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("create webhook request: %w", err)
	}
	timestamp := time.Now().Unix()
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "JobBridge-VideoServer/1.0")
	req.Header.Set(signature.HeaderTimestamp, strconv.FormatInt(timestamp, 10))
	req.Header.Set(signature.HeaderSignature, signature.Sign(d.secret, timestamp, http.MethodPost, d.path, body))
	req.Header.Set(signature.HeaderDelivery, event.EventID)
	req.Header.Set(signature.HeaderEvent, event.Type)

	resp, err := d.client.Do(req)
	if err != nil {
		return fmt.Errorf("send webhook: %w", err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 64*1024))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("webhook returned status %d", resp.StatusCode)
	}
	d.logger.Info("webhook delivered", "event_id", event.EventID, "type", event.Type, "interview_id", event.InterviewID)

	return nil
}

// Shutdown drains queued webhooks until ctx expires.
func (d *Dispatcher) Shutdown(ctx context.Context) error {
	d.mu.Lock()
	if !d.closed {
		d.closed = true
		close(d.queue)
	}
	d.mu.Unlock()

	done := make(chan struct{})
	go func() {
		d.wg.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
