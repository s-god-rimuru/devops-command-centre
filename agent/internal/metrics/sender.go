package metrics

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"time"

	"devops-command-center/agent/internal/config"
)

func Start(ctx context.Context, cfg *config.Config) {
	collector := &Collector{}
	client := &http.Client{
		Timeout: 10 * time.Second,
	}

	interval := cfg.HeartbeatTime
	if interval <= 0 {
		interval = 30 * time.Second
	}

	log.Printf("Metrics service started for agent: %s", cfg.AgentID)

	// Establish the initial CPU counter baseline.
	if _, ready, err := collector.Collect(); err != nil {
		log.Printf("Metrics baseline error: %v", err)
	} else if !ready {
		log.Printf("CPU baseline established; waiting for next sample")
	}

	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Printf("Metrics service stopped")
			return

		case <-ticker.C:
			result, ready, err := collector.Collect()
			if err != nil {
				log.Printf("Metrics collection error: %v", err)
				continue
			}

			if !ready {
				continue
			}

			if err := sendMetrics(ctx, client, cfg, result); err != nil {
				log.Printf("Metrics upload failed: %v", err)
				continue
			}

			log.Printf(
				"Metrics uploaded: CPU=%.2f%% Memory=%.2f%%",
				result.CPUUsagePercent,
				result.MemoryUsagePercent,
			)
		}
	}
}

func sendMetrics(
	ctx context.Context,
	client *http.Client,
	cfg *config.Config,
	metrics *SystemMetrics,
) error {
	payload, err := json.Marshal(metrics)
	if err != nil {
		return fmt.Errorf("encode metrics: %w", err)
	}

	url := fmt.Sprintf(
		"%s/api/v1/agents/%s/metrics",
		cfg.ServerURL,
		cfg.AgentID,
	)

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		url,
		bytes.NewReader(payload),
	)
	if err != nil {
		return fmt.Errorf("create metrics request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+cfg.AgentCredential)

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("send metrics request: %w", err)
	}
	defer resp.Body.Close()

	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("metrics API returned HTTP %d", resp.StatusCode)
	}

	return nil
}
