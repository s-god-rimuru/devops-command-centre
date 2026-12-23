package config

import (
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"
)

type Config struct {
	AgentID         string
	AgentCredential string
	ServerURL       string
	HeartbeatTime   time.Duration
}

func Load() (*Config, error) {
	cfg := &Config{
		AgentID:         os.Getenv("DCC_AGENT_ID"),
		AgentCredential: os.Getenv("DCC_AGENT_CREDENTIAL"),
		ServerURL:       strings.TrimRight(os.Getenv("DCC_SERVER_URL"), "/"),
		HeartbeatTime:   30 * time.Second,
	}

	if cfg.AgentID == "" {
		return nil, fmt.Errorf("DCC_AGENT_ID is required")
	}

	if cfg.AgentCredential == "" {
		return nil, fmt.Errorf("DCC_AGENT_CREDENTIAL is required")
	}

	if cfg.ServerURL == "" {
		return nil, fmt.Errorf("DCC_SERVER_URL is required")
	}

	parsedURL, err := url.ParseRequestURI(cfg.ServerURL)
	if err != nil || parsedURL.Host == "" ||
		(parsedURL.Scheme != "http" && parsedURL.Scheme != "https") {
		return nil, fmt.Errorf("DCC_SERVER_URL must be a valid HTTP or HTTPS URL")
	}

	return cfg, nil
}
