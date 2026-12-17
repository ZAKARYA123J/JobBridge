package metrics

import (
	"fmt"
	"strings"
	"sync/atomic"
)

// Metrics contains lightweight atomic counters exposed in Prometheus text format.
type Metrics struct {
	ActiveConnections atomic.Int64
	ConnectionsTotal  atomic.Int64
	AuthFailures      atomic.Int64
	MessagesIn        atomic.Int64
	MessagesOut       atomic.Int64
	RateLimited       atomic.Int64
	RoomsActive       atomic.Int64
	RoomsCreated      atomic.Int64
	WebhooksSent      atomic.Int64
	WebhooksFailed    atomic.Int64
	WebhookRetries    atomic.Int64
}

// Render returns the current counters in Prometheus text exposition format.
func (m *Metrics) Render() string {
	var b strings.Builder
	writeMetric := func(name, help string, value int64) {
		fmt.Fprintf(&b, "# HELP %s %s\n# TYPE %s gauge\n%s %d\n", name, help, name, name, value)
	}

	writeMetric("jobbridge_video_active_connections", "Active WebSocket connections.", m.ActiveConnections.Load())
	writeMetric("jobbridge_video_connections_total", "Total accepted WebSocket connections.", m.ConnectionsTotal.Load())
	writeMetric("jobbridge_video_auth_failures_total", "Total failed WebSocket authentication attempts.", m.AuthFailures.Load())
	writeMetric("jobbridge_video_messages_received_total", "Total valid signaling messages received.", m.MessagesIn.Load())
	writeMetric("jobbridge_video_messages_sent_total", "Total signaling messages queued.", m.MessagesOut.Load())
	writeMetric("jobbridge_video_rate_limited_total", "Total rate-limited messages.", m.RateLimited.Load())
	writeMetric("jobbridge_video_rooms_active", "Active interview rooms.", m.RoomsActive.Load())
	writeMetric("jobbridge_video_rooms_created_total", "Interview rooms created.", m.RoomsCreated.Load())
	writeMetric("jobbridge_video_webhooks_sent_total", "Laravel webhooks delivered.", m.WebhooksSent.Load())
	writeMetric("jobbridge_video_webhooks_failed_total", "Laravel webhook delivery failures.", m.WebhooksFailed.Load())
	writeMetric("jobbridge_video_webhook_retries_total", "Laravel webhook delivery retries.", m.WebhookRetries.Load())

	return b.String()
}
