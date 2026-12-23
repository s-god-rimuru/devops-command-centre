package executor

import "context"

type Job struct {
	ID         string         `json:"id"`
	Operation  string         `json:"operation"`
	Parameters map[string]any `json:"parameters"`
}

type Result struct {
	JobID   string `json:"jobId"`
	Success bool   `json:"success"`
	Message string `json:"message"`
}

type Executor interface {
	Supports(operation string) bool

	Execute(
		ctx context.Context,
		job Job,
	) (Result, error)
}
