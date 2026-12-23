package main

import "testing"

func TestParseCPU(t *testing.T) {
	cases := map[string]int64{"2": 2000, "500m": 500, "1250m": 1250, "1.5": 1500, "": 0}
	for input, want := range cases {
		if got := parseCPU(input); got != want {
			t.Errorf("parseCPU(%q)=%d, want %d", input, got, want)
		}
	}
}

func TestParseQuantityBytes(t *testing.T) {
	cases := map[string]int64{"1Ki": 1024, "2Mi": 2 * 1024 * 1024, "1Gi": 1024 * 1024 * 1024, "1G": 1_000_000_000, "2048": 2048, "": 0}
	for input, want := range cases {
		if got := parseQuantityBytes(input); got != want {
			t.Errorf("parseQuantityBytes(%q)=%d, want %d", input, got, want)
		}
	}
}

func TestCountPhase(t *testing.T) {
	pods := []PodSnapshot{{Phase: "Running"}, {Phase: "Pending"}, {Phase: "running"}, {Phase: "Failed"}}
	if got := countPhase(pods, "Running"); got != 2 {
		t.Fatalf("countPhase Running=%d, want 2", got)
	}
}

func TestRoundPercent(t *testing.T) {
	if got := roundPercent(83.456); got != 83.46 {
		t.Fatalf("roundPercent(83.456)=%v, want 83.46", got)
	}
}
