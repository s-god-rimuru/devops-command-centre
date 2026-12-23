package network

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
	client := &http.Client{Timeout: 15 * time.Second}
	interval := cfg.HeartbeatTime
	if interval <= 0 {
		interval = 30 * time.Second
	}

	log.Printf("Network monitoring service started for agent: %s", cfg.AgentID)
	if _, err := collector.Collect(); err != nil {
		log.Printf("Network counter baseline failed: %v", err)
	}

	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			log.Println("Network monitoring service stopped")
			return
		case <-ticker.C:
			metrics, err := collector.Collect()
			if err != nil {
				log.Printf("Network collection failed: %v", err)
				continue
			}
			if len(metrics) == 0 {
				log.Println("Network collection found no non-loopback interfaces")
				continue
			}
			if err := sendNetworkMetrics(ctx, client, cfg, metrics); err != nil {
				log.Printf("Network metrics upload failed: %v", err)
				continue
			}
			log.Printf("Network metrics uploaded: %d interface(s)", len(metrics))
		}
	}
}

func sendNetworkMetrics(ctx context.Context, client *http.Client, cfg *config.Config, metrics []NetworkMetric) error {
	payload, err := json.Marshal(metrics)
	if err != nil {
		return fmt.Errorf("encode network metrics: %w", err)
	}
	url := fmt.Sprintf("%s/api/v1/agents/%s/network-metrics", cfg.ServerURL, cfg.AgentID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(payload))
	if err != nil {
		return fmt.Errorf("create network metrics request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+cfg.AgentCredential)

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("send network metrics request: %w", err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("network metrics API returned HTTP %d", resp.StatusCode)
	}
	return nil
}
