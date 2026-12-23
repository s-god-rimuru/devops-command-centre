package main

import (
	"context"
	"devops-command-center/agent/internal/config"
	"devops-command-center/agent/internal/disk"
	"devops-command-center/agent/internal/heartbeat"
	"devops-command-center/agent/internal/metrics"
	"devops-command-center/agent/internal/network"
	"log"
	"os"
	"os/signal"
	"syscall"
)

func main() {
	log.Println("DevOps Command Center Agent starting")

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Configuration error: %v", err)
	}

	ctx, stop := signal.NotifyContext(
		context.Background(),
		os.Interrupt,
		syscall.SIGTERM,
	)
	defer stop()
	go disk.Start(ctx, cfg)
	go heartbeat.Start(ctx, cfg)
	go metrics.Start(ctx, cfg)
	go network.Start(ctx, cfg)
	log.Printf("Agent ID: %s", cfg.AgentID)
	log.Println("Agent initialized successfully")

	<-ctx.Done()

	log.Println("Agent shutting down")
}
