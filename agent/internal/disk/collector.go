package disk

import (
	"syscall"
)

type DiskMetric struct {
	MountPoint     string  `json:"mountPoint"`
	Filesystem     string  `json:"filesystem"`
	TotalBytes     uint64  `json:"totalBytes"`
	UsedBytes      uint64  `json:"usedBytes"`
	AvailableBytes uint64  `json:"availableBytes"`
	UsagePercent   float64 `json:"usagePercent"`
}

func Collect(mountPoint string, filesystem string) (*DiskMetric, error) {
	var stat syscall.Statfs_t

	if err := syscall.Statfs(mountPoint, &stat); err != nil {
		return nil, err
	}

	total := stat.Blocks * uint64(stat.Bsize)
	available := stat.Bavail * uint64(stat.Bsize)

	if total == 0 {
		return nil, nil
	}

	used := total - (stat.Bfree * uint64(stat.Bsize))

	usage := float64(used) / float64(total) * 100

	return &DiskMetric{
		MountPoint:     mountPoint,
		Filesystem:     filesystem,
		TotalBytes:     total,
		UsedBytes:      used,
		AvailableBytes: available,
		UsagePercent:   usage,
	}, nil
}

func CollectAll() ([]DiskMetric, error) {
	mounts, err := DiscoverMounts()
	if err != nil {
		return nil, err
	}

	var results []DiskMetric

	for _, mount := range mounts {
		metric, err := Collect(
			mount.MountPoint,
			mount.Filesystem,
		)

		if err != nil || metric == nil {
			continue
		}

		results = append(results, *metric)
	}

	return results, nil
}
