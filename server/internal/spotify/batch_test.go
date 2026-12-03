package spotify

import (
	"errors"
	"slices"
	"sync"
	"testing"
	"time"
)

func TestBatcher(t *testing.T) {
	tests := []struct {
		name      string
		max       int
		loads     [][]string
		fail      bool
		wantCalls int
	}{
		{name: "loads in one window share a call", max: 50, loads: [][]string{{"a"}, {"b", "c"}, {"d"}}, wantCalls: 1},
		{name: "a full batch goes at once", max: 2, loads: [][]string{{"a", "b"}, {"c", "d"}}, wantCalls: 2},
		{name: "every caller gets the error", max: 50, loads: [][]string{{"a"}, {"b"}}, fail: true, wantCalls: 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var mu sync.Mutex
			var calls [][]string
			run := func(keys []string) error {
				mu.Lock()
				calls = append(calls, slices.Clone(keys))
				mu.Unlock()
				if tt.fail {
					return errors.New("spotify down")
				}
				return nil
			}
			// A long window, so only "full" can send a batch early.
			b := newBatcher(run, 100*time.Millisecond, tt.max)

			start := time.Now()
			errs := make(chan error, len(tt.loads))
			for _, keys := range tt.loads {
				go func() { errs <- b.load(keys) }()
			}
			for range tt.loads {
				if err := <-errs; (err != nil) != tt.fail {
					t.Errorf("err = %v, want failure %v", err, tt.fail)
				}
			}
			if len(calls) != tt.wantCalls {
				t.Errorf("calls = %v, want %d", calls, tt.wantCalls)
			}
			var total int
			for _, c := range calls {
				total += len(c)
			}
			var want int
			for _, l := range tt.loads {
				want += len(l)
			}
			if total != want {
				t.Errorf("sent %d keys, want %d", total, want)
			}
			if tt.max == 2 && time.Since(start) > 50*time.Millisecond {
				t.Errorf("full batches waited for the window (%v)", time.Since(start))
			}
		})
	}
}
