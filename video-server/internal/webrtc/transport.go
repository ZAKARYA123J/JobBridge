package webrtc

// Transport describes how media is carried. The MVP is signaling-only with
// browser-native peer connections; a future Pion SFU can implement this interface.
type Transport interface {
	Mode() string
}

// SignalingTransport is the MVP transport where media flows peer-to-peer.
type SignalingTransport struct{}

// Mode implements Transport.
func (SignalingTransport) Mode() string {
	return "browser-p2p-signaling"
}
