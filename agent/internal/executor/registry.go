package executor

import (
	"fmt"
	"sync"
)

type Registry struct {
	mu        sync.RWMutex
	executors []Executor
}

func NewRegistry() *Registry {
	return &Registry{
		executors: make([]Executor, 0),
	}
}

func (r *Registry) Register(e Executor) {
	r.mu.Lock()
	defer r.mu.Unlock()

	r.executors = append(r.executors, e)
}

func (r *Registry) Get(operation string) (Executor, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, e := range r.executors {
		if e.Supports(operation) {
			return e, nil
		}
	}

	return nil, fmt.Errorf(
		"no executor registered for operation: %s",
		operation,
	)
}
