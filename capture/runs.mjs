const MAX_HISTORY = 12;

export class RunShelf {
  constructor() {
    this.items = new Map();
    this.active = null;
    this.lastSettled = null;
  }

  start(descriptor, frame) {
    const item = {
      ...descriptor,
      frame,
      snapshot: null,
      revision: 0,
      settled: false,
      stopped: false,
      archived: [],
      register: null
    };
    this.items.set(item.id, item);
    this.active = item.id;
    return item;
  }

  retain() {
    if (this.items.size <= MAX_HISTORY) {
      return;
    }
    for (const [id, item] of this.items) {
      if (id === this.active || !item.settled) {
        continue;
      }
      item.frame.remove();
      this.items.delete(id);
      if (this.lastSettled === id) {
        this.lastSettled = null;
      }
      if (this.items.size <= MAX_HISTORY) {
        break;
      }
    }
  }

  onStage(message, source) {
    const item = this.items.get(message.id);
    if (!item || item.frame.contentWindow !== source || message.revision <= item.revision) {
      return null;
    }
    item.revision = message.revision;
    item.snapshot = message.snapshot;
    if (message.settled && !item.settled) {
      item.settled = true;
      this.lastSettled = item.id;
    }
    this.retain();
    return item;
  }

  current() {
    return this.items.get(this.active);
  }

  closestProofSource() {
    const last = this.items.get(this.lastSettled);
    return last?.snapshot ? last : this.current();
  }

  list() {
    return [...this.items.values()].reverse();
  }

  read(id) {
    return this.items.get(id);
  }

  select(id) {
    if (this.items.has(id)) {
      this.active = id;
    }
    return this.current();
  }

  recentUpdates() {
    return this.list().filter(item => item.snapshot).map(item => ({
      id: item.id,
      scenario: item.plan.label,
      revision: item.plan.revision,
      state: this.statusOf(item),
      capturedAt: item.snapshot.capturedAt
    }));
  }

  statusOf(item) {
    if (item.stopped) {
      return '已收场';
    }
    if (item.settled) {
      return '浏览器已完成';
    }
    return item.snapshot ? '排演中' : '打开中';
  }
}
