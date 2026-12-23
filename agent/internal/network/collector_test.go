package network

import "testing"

func TestCounterRate(t *testing.T) {
	if got := counterRate(100, 160, 2); got != 30 {
		t.Fatalf("counterRate() = %v, want 30", got)
	}
}

func TestCounterRateCounterReset(t *testing.T) {
	if got := counterRate(160, 20, 2); got != 0 {
		t.Fatalf("counterRate() after reset = %v, want 0", got)
	}
}

func TestNormalizeState(t *testing.T) {
	cases := map[string]string{
		"up": "up", "UP": "up", "down": "down",
		"lowerlayerdown": "down", "dormant": "down", "unknown-value": "unknown",
	}
	for input, want := range cases {
		if got := normalizeState(input); got != want {
			t.Errorf("normalizeState(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestCollectorCollect(t *testing.T) {
	collector := &Collector{}
	metrics, err := collector.Collect()
	if err != nil {
		t.Fatalf("Collect() returned error: %v", err)
	}
	for i, metric := range metrics {
		if metric.InterfaceName == "" || metric.OperState == "" {
			t.Fatalf("interface sample is missing identity/state: %+v", metric)
		}
		if metric.RXBytesPerSecond < 0 || metric.TXBytesPerSecond < 0 {
			t.Fatalf("initial throughput must not be negative: %+v", metric)
		}
		if i > 0 && metrics[i-1].InterfaceName > metric.InterfaceName {
			t.Fatalf("interfaces are not sorted: %q before %q", metrics[i-1].InterfaceName, metric.InterfaceName)
		}
	}
}
