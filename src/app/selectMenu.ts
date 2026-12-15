/**
 * In-app dropdowns (owner's request: the browser's own list does not follow the theme and fills the screen). Every `<select>` of the
 * app keeps working as before (its value, its `change` event, `replaceChildren` of its options): it is only hidden, and a button with
 * a menu of the theme's colours sits next to it and mirrors it. The mirror is refreshed when the options, `disabled` or the value
 * change (a script setting `select.value` does not fire an event, so the setter is wrapped once).
 */
import { icon } from './icons';

const NATIVE = 'select-native';

/** Wraps the value setters once, so a script's `select.value = x` also updates the button. */
let patched = false;
function patchSetters(): void {
  if (patched) return;
  patched = true;
  for (const name of ['value', 'selectedIndex'] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, name);
    if (!descriptor?.set) continue;
    Object.defineProperty(HTMLSelectElement.prototype, name, {
      ...descriptor,
      set(this: HTMLSelectElement, value: never) {
        (descriptor.set as (v: never) => void).call(this, value);
        this.dispatchEvent(new Event('select-refresh'));
      },
    });
  }
}

function enhance(select: HTMLSelectElement): void {
  if (select.classList.contains(NATIVE) || select.multiple) return;
  select.classList.add(NATIVE);
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');

  const label = document.createElement('span');
  label.className = 'select-current';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.append(label);
  const chevron = document.createElement('span');
  chevron.className = 'select-chevron';
  chevron.append(icon('chevronDown'));
  trigger.append(chevron);
  const menu = document.createElement('div');
  menu.className = 'select-list';
  menu.setAttribute('role', 'listbox');
  menu.hidden = true;
  const wrapper = document.createElement('div');
  wrapper.className = 'select-menu';
  wrapper.append(trigger, menu);
  select.after(wrapper);

  let open = false;
  const close = (): void => {
    if (!open) return;
    open = false;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('resize', close);
    document.removeEventListener('scroll', onScroll, true);
  };
  const outside = (event: Event): void => {
    if (!wrapper.contains(event.target as Node)) close();
  };
  // a scroll inside the list itself must not close it
  const onScroll = (event: Event): void => {
    if (!menu.contains(event.target as Node)) close();
  };

  function refresh(): void {
    const options = Array.from(select.options);
    const current = options[select.selectedIndex];
    label.textContent = current?.textContent ?? '';
    trigger.disabled = select.disabled;
    wrapper.classList.toggle('disabled', select.disabled);
    menu.replaceChildren(
      ...options.map((option, index) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'select-option';
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(index === select.selectedIndex));
        item.disabled = option.disabled;
        item.textContent = option.textContent;
        item.addEventListener('click', () => {
          close();
          if (select.selectedIndex === index) return;
          select.selectedIndex = index;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        return item;
      }),
    );
  }

  function place(): void {
    const box = trigger.getBoundingClientRect();
    const below = window.innerHeight - box.bottom - 8;
    const above = box.top - 8;
    const up = below < 180 && above > below;
    const room = Math.max(120, Math.min(up ? above : below, window.innerHeight * 0.6));
    menu.style.left = `${box.left}px`;
    menu.style.width = `${box.width}px`;
    menu.style.maxHeight = `${room}px`;
    menu.style.top = up ? '' : `${box.bottom + 2}px`;
    menu.style.bottom = up ? `${window.innerHeight - box.top + 2}px` : '';
  }

  trigger.addEventListener('click', () => {
    if (open) return close();
    open = true;
    refresh();
    menu.hidden = false;
    place();
    trigger.setAttribute('aria-expanded', 'true');
    menu.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', onScroll, true);
  });
  wrapper.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      close();
      trigger.focus();
    }
  });

  select.addEventListener('select-refresh', refresh);
  select.addEventListener('change', refresh);
  new MutationObserver(refresh).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'], characterData: true });
  // a label that was hidden (`hidden` on the row) hides the wrapper with it; one that goes away takes the wrapper too
  refresh();
}

/** Enhances every select now and every one added later. */
export function installSelectMenus(root: HTMLElement = document.body): void {
  patchSetters();
  const scan = (node: ParentNode): void => node.querySelectorAll('select').forEach((s) => enhance(s));
  scan(root);
  new MutationObserver((records) => {
    for (const record of records)
      for (const added of record.addedNodes) {
        if (added instanceof HTMLSelectElement) enhance(added);
        else if (added instanceof HTMLElement) scan(added);
      }
  }).observe(root, { childList: true, subtree: true });
}
