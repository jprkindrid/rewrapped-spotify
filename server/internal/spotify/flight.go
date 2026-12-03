package spotify

import "sync"

// flight makes concurrent lookups share work: a key being fetched by one
// caller is waited on by the others instead of fetched again. Keys are
// URIs; use one flight per kind of thing fetched.
type flight struct {
	mu    sync.Mutex
	calls map[string]*call
}

type call struct {
	done chan struct{}
	err  error
}

func newFlight() *flight {
	return &flight{calls: make(map[string]*call)}
}

// do gets every key in keys fetched exactly once across concurrent callers.
// Keys for which have reports true are skipped (another caller finished
// them since this one last looked). Keys already in flight are awaited; the
// rest go to fetch, which must store its results where have can see them.
// It returns fetch's error, or the first error of a fetch it waited on, and
// how many keys this call fetched and waited on, for logging.
func (f *flight) do(keys []string, have func(string) bool, fetch func([]string) error) (fetched, waited int, err error) {
	var mine []string
	var waits []*call

	f.mu.Lock()
	for _, k := range keys {
		if have(k) {
			continue
		}
		if c, ok := f.calls[k]; ok {
			waits = append(waits, c)
			continue
		}
		f.calls[k] = &call{done: make(chan struct{})}
		mine = append(mine, k)
	}
	f.mu.Unlock()

	if len(mine) > 0 {
		err = fetch(mine)
		f.mu.Lock()
		for _, k := range mine {
			c := f.calls[k]
			c.err = err
			close(c.done)
			delete(f.calls, k)
		}
		f.mu.Unlock()
	}

	for _, c := range waits {
		<-c.done
		if c.err != nil && err == nil {
			err = c.err
		}
	}
	return len(mine), len(waits), err
}
