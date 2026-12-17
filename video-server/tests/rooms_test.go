package tests

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"github.com/jobbridge/video-server/internal/events"
	"github.com/jobbridge/video-server/internal/rooms"
)

func newTestManager(t *testing.T, now *time.Time) (*rooms.Manager, *rooms.MemoryStore, *capturePublisher) {
	t.Helper()
	store := rooms.NewMemoryStore()
	publisher := &capturePublisher{}
	manager := rooms.NewManager(store, rooms.Options{
		RoomTTL:        time.Hour,
		EmptyRoomGrace: time.Minute,
		RevocationTTL:  time.Hour,
		MaxPendingICE:  3,
		Publisher:      publisher,
		Logger:         slog.New(slog.NewTextHandler(io.Discard, nil)),
		Now:            func() time.Time { return *now },
	})

	return manager, store, publisher
}

func TestRoomManagerJoinPermissionsAndPresence(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	manager, _, publisher := newTestManager(t, &now)
	ctx := context.Background()

	candidate, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-c1",
	})
	if err != nil {
		t.Fatalf("join candidate: %v", err)
	}
	if candidate.InterviewStarted != true || len(candidate.Room.Participants) != 1 {
		t.Fatalf("unexpected candidate join result: %+v", candidate)
	}
	if publisher.count(events.InterviewStarted) != 1 || publisher.count(events.ParticipantJoined) != 1 {
		t.Fatalf("expected started + joined events, got %+v", publisher.list())
	}
	started := publisher.find(events.InterviewStarted)
	if started == nil || started.InterviewID != 5 || started.RoomID != "interview-5" {
		t.Fatalf("unexpected started event: %+v", started)
	}

	recruiter, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 20, Name: "Recruiter", Role: rooms.RoleRecruiter, ConnectionID: "conn-r1",
	})
	if err != nil {
		t.Fatalf("join recruiter: %v", err)
	}
	if recruiter.InterviewStarted || len(recruiter.Room.Participants) != 2 {
		t.Fatalf("unexpected recruiter join result: %+v", recruiter)
	}
	if publisher.count(events.InterviewStarted) != 1 {
		t.Fatal("interview.started must only fire once")
	}

	// Same role, different user is forbidden.
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 99, Name: "Impostor", Role: rooms.RoleCandidate, ConnectionID: "conn-x",
	}); !errors.Is(err, rooms.ErrForbidden) {
		t.Fatalf("expected forbidden for another candidate, got %v", err)
	}
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 98, Name: "Impostor", Role: rooms.RoleRecruiter, ConnectionID: "conn-y",
	}); !errors.Is(err, rooms.ErrForbidden) {
		t.Fatalf("expected forbidden for another recruiter, got %v", err)
	}
	// Wrong interview ID for an existing room is forbidden.
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 6, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-z",
	}); !errors.Is(err, rooms.ErrForbidden) {
		t.Fatalf("expected forbidden for interview mismatch, got %v", err)
	}

	// Reconnecting with a new connection replaces the old connection.
	reconnect, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-c2",
	})
	if err != nil {
		t.Fatalf("reconnect candidate: %v", err)
	}
	if reconnect.ReplacedConnectionID != "conn-c1" || !reconnect.Reconnected {
		t.Fatalf("expected replaced connection and reconnected flag: %+v", reconnect)
	}

	// Stale connection cannot mark the reconnected participant offline.
	if _, left, err := manager.Leave(ctx, "interview-5", rooms.RoleCandidate, "conn-c1", "disconnected"); !errors.Is(err, rooms.ErrConnectionMismatch) || left {
		t.Fatalf("expected stale leave to be ignored, got left=%v err=%v", left, err)
	}
	room, err := manager.GetRoom(ctx, "interview-5")
	if err != nil || !room.HasConnectedRole(rooms.RoleCandidate) {
		t.Fatalf("candidate should remain connected after stale leave: %+v err=%v", room, err)
	}

	leftParticipant, left, err := manager.Leave(ctx, "interview-5", rooms.RoleCandidate, "conn-c2", "left")
	if err != nil || !left || leftParticipant.Connected {
		t.Fatalf("leave failed: %+v left=%v err=%v", leftParticipant, left, err)
	}
	if publisher.count(events.ParticipantLeft) != 1 {
		t.Fatalf("expected participant.left event, got %+v", publisher.list())
	}
}

func TestRoomManagerRejectsInvalidRolesAndBuffersICE(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	manager, _, _ := newTestManager(t, &now)
	ctx := context.Background()

	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: "admin", ConnectionID: "conn-1",
	}); !errors.Is(err, rooms.ErrInvalidRole) {
		t.Fatalf("expected invalid role error, got %v", err)
	}

	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-1",
	}); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 5; i++ {
		if err := manager.QueueICE(ctx, "interview-5", rooms.RoleCandidate, rooms.RoleRecruiter, []byte(`{"candidate":"cand"}`)); err != nil {
			t.Fatal(err)
		}
	}
	queued, err := manager.DrainQueuedICE(ctx, "interview-5", rooms.RoleRecruiter)
	if err != nil {
		t.Fatal(err)
	}
	if len(queued) != 3 {
		t.Fatalf("expected ICE queue capped at 3, got %d", len(queued))
	}
	queuedAgain, err := manager.DrainQueuedICE(ctx, "interview-5", rooms.RoleRecruiter)
	if err != nil || len(queuedAgain) != 0 {
		t.Fatalf("expected queue drained, got %+v err=%v", queuedAgain, err)
	}

	seq1, err := manager.NextChatSequence(ctx, "interview-5")
	if err != nil || seq1 != 1 {
		t.Fatalf("expected sequence 1, got %d err=%v", seq1, err)
	}
	seq2, err := manager.NextChatSequence(ctx, "interview-5")
	if err != nil || seq2 != 2 {
		t.Fatalf("expected sequence 2, got %d err=%v", seq2, err)
	}
}

func TestRoomManagerCloseRoomRevokesInterview(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	manager, store, publisher := newTestManager(t, &now)
	ctx := context.Background()

	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-1",
	}); err != nil {
		t.Fatal(err)
	}
	closed, err := manager.CloseRoom(ctx, "interview-5", "ended", true)
	if err != nil {
		t.Fatal(err)
	}
	if closed == nil || closed.InterviewID != 5 {
		t.Fatalf("unexpected closed room: %+v", closed)
	}
	if publisher.count(events.InterviewEnded) != 1 {
		t.Fatalf("expected interview.ended event, got %+v", publisher.list())
	}
	if _, err := store.GetRoom(ctx, "interview-5"); !errors.Is(err, rooms.ErrRoomNotFound) {
		t.Fatalf("expected room removed, got %v", err)
	}
	revoked, err := store.IsInterviewRevoked(ctx, 5)
	if err != nil || !revoked {
		t.Fatalf("expected interview revocation, revoked=%v err=%v", revoked, err)
	}
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-5", InterviewID: 5, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-2",
	}); !errors.Is(err, rooms.ErrInterviewRevoked) {
		t.Fatalf("expected revoked join rejection, got %v", err)
	}
}

func TestRoomManagerCleanupExpiredAndInactiveRooms(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	manager, _, publisher := newTestManager(t, &now)
	ctx := context.Background()

	// Inactivity cleanup after both participants leave.
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-1", InterviewID: 1, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-1",
	}); err != nil {
		t.Fatal(err)
	}
	if _, _, err := manager.Leave(ctx, "interview-1", rooms.RoleCandidate, "conn-1", "left"); err != nil {
		t.Fatal(err)
	}
	now = now.Add(30 * time.Second)
	if closed := manager.CleanupExpired(ctx); len(closed) != 0 {
		t.Fatalf("room should still be in grace period, got %+v", closed)
	}
	now = now.Add(31 * time.Second)
	closed := manager.CleanupExpired(ctx)
	if len(closed) != 1 || closed[0].ID != "interview-1" {
		t.Fatalf("expected room cleanup, got %+v", closed)
	}
	if publisher.count(events.InterviewEnded) != 1 {
		t.Fatal("cleanup should emit interview.ended for started room")
	}

	// Hard expiry cleanup.
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-2", InterviewID: 2, UserID: 11, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-2",
	}); err != nil {
		t.Fatal(err)
	}
	now = now.Add(61 * time.Minute)
	closed = manager.CleanupExpired(ctx)
	if len(closed) != 1 || closed[0].ID != "interview-2" {
		t.Fatalf("expected expired room cleanup, got %+v", closed)
	}
}

func TestRoomManagerCloseInterviewClosesAllMatchingRooms(t *testing.T) {
	now := time.Date(2026, 12, 17, 10, 0, 0, 0, time.UTC)
	manager, store, _ := newTestManager(t, &now)
	ctx := context.Background()

	for _, roomID := range []string{"interview-9-a", "interview-9-b"} {
		if _, err := manager.Join(ctx, rooms.JoinRequest{
			RoomID: roomID, InterviewID: 9, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-" + roomID,
		}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := manager.Join(ctx, rooms.JoinRequest{
		RoomID: "interview-10", InterviewID: 10, UserID: 10, Name: "Candidate", Role: rooms.RoleCandidate, ConnectionID: "conn-10",
	}); err != nil {
		t.Fatal(err)
	}
	closed, err := manager.CloseInterview(ctx, 9, "cancelled")
	if err != nil {
		t.Fatal(err)
	}
	if len(closed) != 2 {
		t.Fatalf("expected two rooms closed, got %d", len(closed))
	}
	if _, err := store.GetRoom(ctx, "interview-10"); err != nil {
		t.Fatalf("unrelated interview room must remain: %v", err)
	}
	revoked, _ := store.IsInterviewRevoked(ctx, 9)
	if !revoked {
		t.Fatal("interview 9 must be revoked")
	}
	revokedOther, _ := store.IsInterviewRevoked(ctx, 10)
	if revokedOther {
		t.Fatal("interview 10 must not be revoked")
	}
}
