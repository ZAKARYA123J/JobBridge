package tests

import "fmt"

func fmtSscan(input string, out *int64) (int, error) {
	return fmt.Sscan(input, out)
}
