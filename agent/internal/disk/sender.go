package disk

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

const collectionInterval = 60 * time.Second

func Start(ctx context.Context, cfg *config.Config) {
	client := &http.Client{
		Timeout: 15 * time.Second,
	}

	log.Printf("Disk monitoring service started for agent: %s", cfg.AgentID)

	// Collect immediately when the service starts.
	collectAndSend(ctx, client, cfg)

	ticker := time.NewTicker(collectionInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			log.Println("Disk monitoring service stopped")
			return

		case <-ticker.C:
			collectAndSend(ctx, client, cfg)
		}
	}
}

func collectAndSend(
	ctx context.Context,
	client *http.Client,
	cfg *config.Config,
) {
	metrics, err := CollectAll()
	if err != nil {
		log.Printf("Disk collection failed: %v", err)
		return
	}

	if len(metrics) == 0 {
		log.Println("Disk collection returned no supported filesystems")
		return
	}

	if err := sendDiskMetrics(ctx, client, cfg, metrics); err != nil {
		log.Printf("Disk metrics upload failed: %v", err)
		return
	}

	log.Printf("Disk metrics uploaded: %d filesystem(s)", len(metrics))

	for _, metric := range metrics {
		log.Printf(
			"Disk: mount=%s filesystem=%s usage=%.2f%% total=%.2f GB available=%.2f GB",
			metric.MountPoint,
			metric.Filesystem,
			metric.UsagePercent,
			float64(metric.TotalBytes)/(1024*1024*1024),
			float64(metric.AvailableBytes)/(1024*1024*1024),
		)
	}
}

func sendDiskMetrics(
	ctx context.Context,
	client *http.Client,
	cfg *config.Config,
	metrics []DiskMetric,
) error {
	payload, err := json.Marshal(metrics)
	if err != nil {
		return fmt.Errorf("encode disk metrics: %w", err)
	}

	url := fmt.Sprintf(
		"%s/api/v1/agents/%s/disk-metrics",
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
		return fmt.Errorf("create disk metrics request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+cfg.AgentCredential)

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("send disk metrics request: %w", err)
	}
	defer resp.Body.Close()

	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("disk metrics API returned HTTP %d", resp.StatusCode)
	}

	return nil
}
