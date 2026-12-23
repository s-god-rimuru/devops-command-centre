package jobs

import (
	"context"
	"log"
)

func StartConsumer(ctx context.Context) {
	log.Println("Job consumer initialized")

	<-ctx.Done()

	log.Println("Job consumer stopped")
}
