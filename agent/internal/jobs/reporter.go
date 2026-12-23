package jobs

import "log"

func ReportResult(jobID string, success bool, message string) {
	log.Printf(
		"Job result: id=%s success=%t message=%s",
		jobID,
		success,
		message,
	)
}
