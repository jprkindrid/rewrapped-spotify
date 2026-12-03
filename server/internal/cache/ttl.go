package cache

import (
	"container/list"
	"sync"
	"time"
)

// TTLCache is a size-bounded LRU of string keys to values that expire after
// ttl. It is safe for concurrent use.
type TTLCache[V any] struct {
	mu       sync.Mutex
	items    map[string]*list.Element
	order    *list.List // front = most recently used
	maxItems int
	ttl      time.Duration
	now      func() time.Time // swapped in tests
}

type ttlEntry[V any] struct {
	key       string
	value     V
	expiresAt time.Time
}

func NewTTLCache[V any](ttl time.Duration, maxItems int) *TTLCache[V] {
	return &TTLCache[V]{
		items:    make(map[string]*list.Element),
		order:    list.New(),
		maxItems: maxItems,
		ttl:      ttl,
		now:      time.Now,
	}
}

func (c *TTLCache[V]) Get(key string) (V, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()

	var zero V
	elem, ok := c.items[key]
	if !ok {
		return zero, false
	}
	e := elem.Value.(*ttlEntry[V])
	if c.now().After(e.expiresAt) {
		c.order.Remove(elem)
		delete(c.items, key)
		return zero, false
	}
	c.order.MoveToFront(elem)
	return e.value, true
}

func (c *TTLCache[V]) Set(key string, value V) {
	c.mu.Lock()
	defer c.mu.Unlock()

	expiresAt := c.now().Add(c.ttl)
	if elem, ok := c.items[key]; ok {
		e := elem.Value.(*ttlEntry[V])
		e.value = value
		e.expiresAt = expiresAt
		c.order.MoveToFront(elem)
		return
	}

	if c.order.Len() >= c.maxItems {
		if oldest := c.order.Back(); oldest != nil {
			c.order.Remove(oldest)
			delete(c.items, oldest.Value.(*ttlEntry[V]).key)
		}
	}
	c.items[key] = c.order.PushFront(&ttlEntry[V]{key: key, value: value, expiresAt: expiresAt})
}

func (c *TTLCache[V]) Len() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.order.Len()
}
