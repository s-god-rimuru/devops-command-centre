package disk

import (
	"bufio"
	"os"
	"sort"
	"strings"
)

type Mount struct {
	MountPoint string
	Filesystem string
	Source     string
	DeviceID   string
}

var excludedFilesystems = map[string]bool{
	"proc":          true,
	"sysfs":         true,
	"devtmpfs":      true,
	"tmpfs":         true,
	"cgroup":        true,
	"cgroup2":       true,
	"overlay":       true,
	"squashfs":      true,
	"tracefs":       true,
	"debugfs":       true,
	"securityfs":    true,
	"pstore":        true,
	"bpf":           true,
	"autofs":        true,
	"mqueue":        true,
	"hugetlbfs":     true,
	"fusectl":       true,
	"configfs":      true,
	"rpc_pipefs":    true,
	"nsfs":          true,
	"ramfs":         true,
	"binfmt_misc":   true,
	"rootfs":        true,
	"fuse.snapfuse": true,
}

func decodeMountPath(path string) string {
	replacer := strings.NewReplacer(
		`\040`, " ",
		`\011`, "\t",
		`\012`, "\n",
		`\134`, `\`,
	)

	return replacer.Replace(path)
}

func DiscoverMounts() ([]Mount, error) {
	file, err := os.Open("/proc/self/mountinfo")
	if err != nil {
		return nil, err
	}
	defer file.Close()

	var mounts []Mount

	scanner := bufio.NewScanner(file)
	scanner.Buffer(make([]byte, 4096), 1024*1024)

	for scanner.Scan() {
		line := scanner.Text()

		separator := strings.Index(line, " - ")
		if separator < 0 {
			continue
		}

		before := strings.Fields(line[:separator])
		after := strings.Fields(line[separator+3:])

		if len(before) < 6 || len(after) < 2 {
			continue
		}

		deviceID := before[2]
		mountPoint := decodeMountPath(before[4])
		mountOptions := strings.Split(before[5], ",")

		filesystem := after[0]
		source := decodeMountPath(after[1])

		if excludedFilesystems[filesystem] {
			continue
		}

		// Ignore read-only system mounts.
		readOnly := false
		for _, option := range mountOptions {
			if option == "ro" {
				readOnly = true
				break
			}
		}

		if readOnly {
			continue
		}

		mounts = append(mounts, Mount{
			MountPoint: mountPoint,
			Filesystem: filesystem,
			Source:     source,
			DeviceID:   deviceID,
		})
	}

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	// Prefer the root filesystem when selecting duplicate ext4 devices.
	sort.Slice(mounts, func(i, j int) bool {
		if mounts[i].MountPoint == "/" {
			return true
		}
		if mounts[j].MountPoint == "/" {
			return false
		}
		return mounts[i].MountPoint < mounts[j].MountPoint
	})

	seenExt4Devices := make(map[string]bool)
	seenMountPoints := make(map[string]bool)

	var filtered []Mount

	for _, mount := range mounts {
		if seenMountPoints[mount.MountPoint] {
			continue
		}

		seenMountPoints[mount.MountPoint] = true

		// Deduplicate ext4 bind mounts sharing the same device.
		if mount.Filesystem == "ext4" {
			if seenExt4Devices[mount.DeviceID] {
				continue
			}

			seenExt4Devices[mount.DeviceID] = true
		}

		filtered = append(filtered, mount)
	}

	return filtered, nil
}
