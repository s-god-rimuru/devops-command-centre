package network

import (
	"bufio"
	"fmt"
	"net"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

const procNetDevPath = "/proc/net/dev"
const sysClassNetPath = "/sys/class/net"

// NetworkMetric is one interface counter sample plus rates derived from the
// previous sample. Counters are cumulative since interface creation/reset.
type NetworkMetric struct {
	InterfaceName      string  `json:"interfaceName"`
	InterfaceIndex     int     `json:"interfaceIndex"`
	MACAddress         string  `json:"macAddress"`
	IPAddresses        string  `json:"ipAddresses"`
	OperState          string  `json:"operState"`
	RXBytes            int64   `json:"rxBytes"`
	TXBytes            int64   `json:"txBytes"`
	RXPackets          int64   `json:"rxPackets"`
	TXPackets          int64   `json:"txPackets"`
	RXErrors           int64   `json:"rxErrors"`
	TXErrors           int64   `json:"txErrors"`
	RXDropped          int64   `json:"rxDropped"`
	TXDropped          int64   `json:"txDropped"`
	RXBytesPerSecond   float64 `json:"rxBytesPerSecond"`
	TXBytesPerSecond   float64 `json:"txBytesPerSecond"`
	RXPacketsPerSecond float64 `json:"rxPacketsPerSecond"`
	TXPacketsPerSecond float64 `json:"txPacketsPerSecond"`
}

type counters struct {
	rxBytes, txBytes     int64
	rxPackets, txPackets int64
	rxErrors, txErrors   int64
	rxDropped, txDropped int64
}

type interfaceSample struct {
	counters counters
	index    int
	mac      string
	ips      string
	state    string
}

// Collector retains only the previous counter snapshot in memory. A process
// restart establishes a fresh baseline; it never invents a throughput rate.
type Collector struct {
	previous map[string]interfaceSample
	lastAt   time.Time
}

func (c *Collector) Collect() ([]NetworkMetric, error) {
	now := time.Now()
	current, err := readInterfaceSamples()
	if err != nil {
		return nil, err
	}

	elapsed := now.Sub(c.lastAt).Seconds()
	results := make([]NetworkMetric, 0, len(current))

	for name, sample := range current {
		metric := NetworkMetric{
			InterfaceName:  name,
			InterfaceIndex: sample.index,
			MACAddress:     sample.mac,
			IPAddresses:    sample.ips,
			OperState:      sample.state,
			RXBytes:        sample.counters.rxBytes,
			TXBytes:        sample.counters.txBytes,
			RXPackets:      sample.counters.rxPackets,
			TXPackets:      sample.counters.txPackets,
			RXErrors:       sample.counters.rxErrors,
			TXErrors:       sample.counters.txErrors,
			RXDropped:      sample.counters.rxDropped,
			TXDropped:      sample.counters.txDropped,
		}

		previous, found := c.previous[name]
		if found && elapsed > 0 {
			metric.RXBytesPerSecond = counterRate(previous.counters.rxBytes, sample.counters.rxBytes, elapsed)
			metric.TXBytesPerSecond = counterRate(previous.counters.txBytes, sample.counters.txBytes, elapsed)
			metric.RXPacketsPerSecond = counterRate(previous.counters.rxPackets, sample.counters.rxPackets, elapsed)
			metric.TXPacketsPerSecond = counterRate(previous.counters.txPackets, sample.counters.txPackets, elapsed)
		}
		results = append(results, metric)
	}

	sort.Slice(results, func(i, j int) bool {
		return results[i].InterfaceName < results[j].InterfaceName
	})

	c.previous = current
	c.lastAt = now
	return results, nil
}

func counterRate(previous, current int64, seconds float64) float64 {
	// A counter may reset after an interface restart. Treat that interval as
	// a new baseline instead of reporting a negative or misleading rate.
	if current < previous || seconds <= 0 {
		return 0
	}
	return float64(current-previous) / seconds
}

func readInterfaceSamples() (map[string]interfaceSample, error) {
	file, err := os.Open(procNetDevPath)
	if err != nil {
		return nil, fmt.Errorf("open %s: %w", procNetDevPath, err)
	}
	defer file.Close()

	addresses := make(map[string]string)
	ifaces, ifaceErr := net.Interfaces()
	if ifaceErr == nil {
		for _, iface := range ifaces {
			addrs, err := iface.Addrs()
			if err != nil {
				continue
			}
			values := make([]string, 0, len(addrs))
			for _, addr := range addrs {
				values = append(values, addr.String())
			}
			addresses[iface.Name] = strings.Join(values, ",")
		}
	}

	results := make(map[string]interfaceSample)
	scanner := bufio.NewScanner(file)
	lineNumber := 0
	for scanner.Scan() {
		lineNumber++
		line := scanner.Text()
		if lineNumber <= 2 {
			continue // /proc/net/dev contains two header lines.
		}

		parts := strings.SplitN(line, ":", 2)
		if len(parts) != 2 {
			continue
		}
		name := strings.TrimSpace(parts[0])
		if name == "" || name == "lo" {
			continue
		}

		fields := strings.Fields(parts[1])
		if len(fields) < 16 {
			continue
		}
		values := make([]int64, 16)
		for i := range values {
			value, parseErr := strconv.ParseInt(fields[i], 10, 64)
			if parseErr != nil || value < 0 {
				return nil, fmt.Errorf("parse network counters for %s: invalid value %q", name, fields[i])
			}
			values[i] = value
		}

		results[name] = interfaceSample{
			counters: counters{
				rxBytes: values[0], rxPackets: values[1], rxErrors: values[2], rxDropped: values[3],
				txBytes: values[8], txPackets: values[9], txErrors: values[10], txDropped: values[11],
			},
			index: readIntFile(filepath.Join(sysClassNetPath, name, "ifindex")),
			mac:   readStringFile(filepath.Join(sysClassNetPath, name, "address")),
			ips:   truncate(addresses[name], 512),
			state: normalizeState(readStringFile(filepath.Join(sysClassNetPath, name, "operstate"))),
		}
	}
	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("read %s: %w", procNetDevPath, err)
	}

	return results, nil
}

func readStringFile(path string) string {
	data, err := os.ReadFile(path)
	if err != nil {
		return "unknown"
	}
	return strings.TrimSpace(string(data))
}

func readIntFile(path string) int {
	value, err := strconv.Atoi(readStringFile(path))
	if err != nil || value < 0 {
		return 0
	}
	return value
}

func truncate(value string, maxBytes int) string {
	if len(value) <= maxBytes {
		return value
	}
	return value[:maxBytes]
}

func normalizeState(value string) string {
	switch strings.ToLower(value) {
	case "up":
		return "up"
	case "down", "lowerlayerdown", "dormant", "notpresent":
		return "down"
	default:
		return "unknown"
	}
}
