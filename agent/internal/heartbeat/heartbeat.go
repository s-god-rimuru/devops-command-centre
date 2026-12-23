package heartbeat

import (
	"bytes"
	"context"
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"time"

	"devops-command-center/agent/internal/config"
	"devops-command-center/agent/internal/inventory"
	"devops-command-center/agent/internal/transport"
)

func Start(ctx context.Context, cfg *config.Config) {
	client := transport.NewHTTPClient()
	ticker := time.NewTicker(cfg.HeartbeatTime)
	defer ticker.Stop()

	log.Printf("Heartbeat service started for agent: %s", cfg.AgentID)

	sendHeartbeat(ctx, client, cfg)

	for {
		select {
		case <-ctx.Done():
			log.Println("Heartbeat service stopped")
			return

		case <-ticker.C:
			sendHeartbeat(ctx, client, cfg)
		}
	}
}

func sendHeartbeat(
	ctx context.Context,
	client *http.Client,
	cfg *config.Config,
) {
	systemInfo, err := inventory.Collect()
	if err != nil {
		log.Printf("Inventory collection failed: %v", err)
		return
	}

	body, err := json.Marshal(systemInfo)
	if err != nil {
		log.Printf("Inventory JSON encoding failed: %v", err)
		return
	}

	endpoint := cfg.ServerURL +
		"/api/v1/agents/" +
		url.PathEscape(cfg.AgentID) +
		"/heartbeat"

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		endpoint,
		bytes.NewReader(body),
	)
	if err != nil {
		log.Printf("Could not create heartbeat request: %v", err)
		return
	}

	req.Header.Set("Authorization", "Bearer "+cfg.AgentCredential)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	resp, err := client.Do(req)
	if err != nil {
		if ctx.Err() == nil {
			log.Printf("Heartbeat failed: %v", err)
		}
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < http.StatusOK ||
		resp.StatusCode >= http.StatusMultipleChoices {
		log.Printf("Heartbeat rejected by server: HTTP %d", resp.StatusCode)
		return
	}

	log.Printf(
		"Heartbeat successful: agent=%s status=ONLINE hostname=%s cpu=%d memory=%d bytes ip=%s",
		cfg.AgentID,
		systemInfo.Hostname,
		systemInfo.CPUCores,
		systemInfo.MemoryBytes,
		systemInfo.IPAddress,
	)
}
