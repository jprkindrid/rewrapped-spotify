package spotify

import (
	"sync"
	"time"
)

// batchWindow is how long the first URI of a batch waits for others to
// join it. Short next to a Spotify round trip (a few hundred ms), long
// enough to catch the lookups a single page load fires at once.
const batchWindow = 15 * time.Millisecond

// batcher merges loads that arrive close together into one call to run, so
// separate lookups for different URIs share a Spotify request. A batch is
// sent when the window closes or once it holds max keys, whichever comes
// first. run gets every key in the batch (it chunks further if it must);
// each caller gets the batch's error.
type batcher struct {
	run    func(keys []string) error
	window time.Duration
	max    int

	mu      sync.Mutex
	pending *batch
}

type batch struct {
	keys  []string
	done  chan struct{}
	err   error
	timer *time.Timer
}

func newBatcher(run func([]string) error, window time.Duration, max int) *batcher {
	return &batcher{run: run, window: window, max: max}
}

// load adds keys to the open batch (starting one if needed) and blocks until
// that batch has been sent and stored.
func (b *batcher) load(keys []string) error {
	if len(keys) == 0 {
		return nil
	}

	b.mu.Lock()
	cur := b.pending
	if cur == nil {
		cur = &batch{done: make(chan struct{})}
		cur.timer = time.AfterFunc(b.window, func() { b.flush(cur) })
		b.pending = cur
	}
	cur.keys = append(cur.keys, keys...)
	// A full batch is closed while still holding the lock, so the next load
	// starts a fresh batch instead of piling onto this one.
	full := len(cur.keys) >= b.max && b.detach(cur)
	b.mu.Unlock()

	if full {
		b.send(cur)
	}
	<-cur.done
	return cur.err
}

// flush is the timer's way in: it sends bt unless filling it already did.
func (b *batcher) flush(bt *batch) {
	b.mu.Lock()
	ok := b.detach(bt)
	b.mu.Unlock()
	if ok {
		b.send(bt)
	}
}

// detach closes bt to new keys if it is still the open batch, reporting
// whether it was. Callers hold b.mu.
func (b *batcher) detach(bt *batch) bool {
	if b.pending != bt {
		return false
	}
	b.pending = nil
	bt.timer.Stop()
	return true
}

func (b *batcher) send(bt *batch) {
	bt.err = b.run(bt.keys)
	close(bt.done)
}
