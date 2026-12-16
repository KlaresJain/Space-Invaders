'use strict';
// Kleines "Immediate-Mode"-UI für Menüs: Buttons werden jedes Bild neu gezeichnet,
// die Auswahl geht per Maus/Touch oder Pfeiltasten + Enter.
const UI = {
  focus: 0,
  count: 0,
  prevCount: 0,

  reset() {
    this.focus = 0;
    this.prevCount = 0;
  },

  begin() {
    this.count = 0;
    if (this.prevCount > 0) {
      if (Input.wasPressed('ArrowDown', 'KeyS', 'ArrowRight', 'KeyD')) {
        this.focus = (this.focus + 1) % this.prevCount;
        Audio8.play('move');
      }
      if (Input.wasPressed('ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA')) {
        this.focus = (this.focus - 1 + this.prevCount) % this.prevCount;
        Audio8.play('move');
      }
    }
  },

  end() {
    this.prevCount = this.count;
    if (this.focus >= this.count) this.focus = Math.max(0, this.count - 1);
  },

  // Zeichnet einen Button und liefert true, wenn er ausgelöst wurde.
  // opts: { disabled, color, align, sub, subColor, bare, silent, draw(ctx, x, y, w, h, focused) }
  button(ctx, label, x, y, w, h, opts = {}) {
    const i = this.count++;
    const p = Input.pointer;
    const hover = p.x >= x && p.x < x + w && p.y >= y && p.y < y + h;
    if (hover && p.moved && this.focus !== i) this.focus = i;
    const focused = this.focus === i;

    const color = opts.color || COL.ui;
    if (!opts.bare) {
      ctx.fillStyle = focused ? COL.panel2 : COL.panel;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = focused ? COL.accent : COL.faint;
      ctx.fillRect(x, y, w, 1);
      ctx.fillRect(x, y + h - 1, w, 1);
      ctx.fillRect(x, y, 1, h);
      ctx.fillRect(x + w - 1, y, 1, h);
    }
    if (focused && !opts.bare) {
      // kleine Pfeil-Markierung links
      Font.draw(ctx, '>', x + 3, y + Math.floor((h - 7) / 2), COL.accent);
    }

    if (opts.draw) {
      opts.draw(ctx, x, y, w, h, focused);
    } else {
      const ty = y + Math.floor((h - 7) / 2);
      const tc = opts.disabled ? COL.dim : focused ? COL.accent : color;
      if (opts.align === 'left') Font.draw(ctx, label, x + 12, ty, tc);
      else Font.draw(ctx, label, x + w / 2, ty, tc, { align: 'center' });
      if (opts.sub) Font.draw(ctx, opts.sub, x + w - 6, ty, opts.subColor || COL.dim, { align: 'right' });
    }

    let activated = false;
    if (hover && p.clicked) activated = true;
    if (focused && Input.wasPressed('Enter', 'Space', 'NumpadEnter')) activated = true;
    if (!activated) return false;
    if (opts.disabled) {
      Audio8.play('deny');
      return false;
    }
    if (!opts.silent) Audio8.play('select');
    return true;
  },

  panel(ctx, x, y, w, h, border = COL.faint) {
    ctx.fillStyle = COL.panel;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = border;
    ctx.fillRect(x, y, w, 1);
    ctx.fillRect(x, y + h - 1, w, 1);
    ctx.fillRect(x, y, 1, h);
    ctx.fillRect(x + w - 1, y, 1, h);
  },
};
