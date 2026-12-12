const MAX_HISTORY = 12;

export class RunShelf {
  constructor() {
    this.items = new Map();
    this.active = null;
    this.lastSettled = null;
    // 并排核对台的左右两个场次位：保存的是排演 id，与 DOM 位置无关。
    this.slots = [null, null];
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
    if (this.slots[0] === null) {
      this.slots[0] = item.id;
    } else if (this.slots[1] === null) {
      this.slots[1] = item.id;
    }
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
      for (const index of [0, 1]) {
        if (this.slots[index] === id) {
          this.slots[index] = null;
        }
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

  // 交卷只允许使用明确指定的场次；快照必须来自该场本身。
  proofSource(id) {
    const item = this.items.get(id);
    return item?.snapshot ? item : null;
  }

  closestProofSource() {
    const active = this.current();
    if (active?.snapshot) {
      return active;
    }
    return this.list().find(item => item.snapshot) ?? null;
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

  // 返回某场在并排台上的位置：左场 / 右场 / 双位之外的附加场。
  sideOf(id) {
    if (this.slots[0] === id) {
      return 'left';
    }
    if (this.slots[1] === id) {
      return 'right';
    }
    return 'extra';
  }

  swapSides() {
    [this.slots[0], this.slots[1]] = [this.slots[1], this.slots[0]];
    return this.slots;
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
