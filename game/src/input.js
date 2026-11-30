// Dayseed — keyboard and mouse, kept in one place so main.js only asks questions.
export class Input {
  constructor(canvas) {
    this.up = false; this.down = false; this.left = false; this.right = false;
    this.mouseX = 0; this.mouseY = 0; this.mouseDown = false;
    this.clicked = false; // set on a click, consumed by main.js each frame
    this.pressed = new Set(); // keys pressed since the last frame, consumed the same way
    this.canvas = canvas;
    this.onKey = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') { this.up = true; e.preventDefault(); }
      if (k === 's' || k === 'arrowdown') { this.down = true; e.preventDefault(); }
      if (k === 'a' || k === 'arrowleft') { this.left = true; e.preventDefault(); }
      if (k === 'd' || k === 'arrowright') { this.right = true; e.preventDefault(); }
      if (k === ' ') e.preventDefault();
      this.pressed.add(k);
    };
    this.onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') this.up = false;
      if (k === 's' || k === 'arrowdown') this.down = false;
      if (k === 'a' || k === 'arrowleft') this.left = false;
      if (k === 'd' || k === 'arrowright') this.right = false;
    };
    this.onMouseMove = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    };
    this.onMouseDown = (e) => {
      this.onMouseMove(e);
      this.mouseDown = true;
      this.clicked = true;
    };
    this.onMouseUp = () => { this.mouseDown = false; };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  /** True once for each press of `key` since the last call. */
  consume(key) {
    if (this.pressed.has(key)) { this.pressed.delete(key); return true; }
    return false;
  }

  consumeClick() {
    const c = this.clicked;
    this.clicked = false;
    return c;
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}
