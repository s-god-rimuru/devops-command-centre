package metrics

import (
	"bufio"
	"fmt"
	"os"
	"runtime"
	"strconv"
	"strings"
)

type SystemMetrics struct {
	CPUUsagePercent    float64 `json:"cpuUsagePercent"`
	MemoryUsedBytes    int64   `json:"memoryUsedBytes"`
	MemoryTotalBytes   int64   `json:"memoryTotalBytes"`
	MemoryUsagePercent float64 `json:"memoryUsagePercent"`
}

type Collector struct {
	previousTotal uint64
	previousIdle  uint64
	initialized   bool
}

// Collect calculates CPU utilization from two successive /proc/stat samples
// and memory utilization from /proc/meminfo.
func (c *Collector) Collect() (*SystemMetrics, bool, error) {
	if runtime.GOOS != "linux" {
		return nil, false, fmt.Errorf("metrics collection currently supports Linux only")
	}

	total, idle, err := readCPUStats()
	if err != nil {
		return nil, false, err
	}

	if !c.initialized {
		c.previousTotal = total
		c.previousIdle = idle
		c.initialized = true
		return nil, false, nil
	}

	if total <= c.previousTotal {
		return nil, false, fmt.Errorf("invalid CPU counter delta")
	}

	totalDelta := total - c.previousTotal
	idleDelta := idle - c.previousIdle

	c.previousTotal = total
	c.previousIdle = idle

	if idleDelta > totalDelta {
		return nil, false, fmt.Errorf("invalid CPU idle counter delta")
	}

	cpuUsage := float64(totalDelta-idleDelta) / float64(totalDelta) * 100

	memoryUsed, memoryTotal, err := readMemoryStats()
	if err != nil {
		return nil, false, err
	}

	memoryUsage := float64(memoryUsed) / float64(memoryTotal) * 100

	return &SystemMetrics{
		CPUUsagePercent:    cpuUsage,
		MemoryUsedBytes:    memoryUsed,
		MemoryTotalBytes:   memoryTotal,
		MemoryUsagePercent: memoryUsage,
	}, true, nil
}

func readCPUStats() (uint64, uint64, error) {
	file, err := os.Open("/proc/stat")
	if err != nil {
		return 0, 0, fmt.Errorf("open /proc/stat: %w", err)
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	if !scanner.Scan() {
		if err := scanner.Err(); err != nil {
			return 0, 0, err
		}
		return 0, 0, fmt.Errorf("empty /proc/stat")
	}

	fields := strings.Fields(scanner.Text())
	if len(fields) < 8 || fields[0] != "cpu" {
		return 0, 0, fmt.Errorf("unexpected CPU statistics in /proc/stat")
	}

	var total uint64
	for i := 1; i <= 8; i++ {
		value, err := strconv.ParseUint(fields[i], 10, 64)
		if err != nil {
			return 0, 0, fmt.Errorf("parse CPU counter: %w", err)
		}
		total += value
	}

	idle, err := strconv.ParseUint(fields[4], 10, 64)
	if err != nil {
		return 0, 0, fmt.Errorf("parse CPU idle counter: %w", err)
	}

	iowait, err := strconv.ParseUint(fields[5], 10, 64)
	if err != nil {
		return 0, 0, fmt.Errorf("parse CPU iowait counter: %w", err)
	}

	return total, idle + iowait, nil
}

func readMemoryStats() (int64, int64, error) {
	file, err := os.Open("/proc/meminfo")
	if err != nil {
		return 0, 0, fmt.Errorf("open /proc/meminfo: %w", err)
	}
	defer file.Close()

	var totalKB, availableKB int64

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		fields := strings.Fields(scanner.Text())
		if len(fields) < 2 {
			continue
		}

		switch fields[0] {
		case "MemTotal:":
			totalKB, err = strconv.ParseInt(fields[1], 10, 64)
		case "MemAvailable:":
			availableKB, err = strconv.ParseInt(fields[1], 10, 64)
		default:
			continue
		}

		if err != nil {
			return 0, 0, fmt.Errorf("parse memory information: %w", err)
		}
	}

	if err := scanner.Err(); err != nil {
		return 0, 0, err
	}

	if totalKB <= 0 || availableKB < 0 || availableKB > totalKB {
		return 0, 0, fmt.Errorf("invalid memory information in /proc/meminfo")
	}

	totalBytes := totalKB * 1024
	usedBytes := (totalKB - availableKB) * 1024

	return usedBytes, totalBytes, nil
}
