/** Document-positioned, untransformed layout. Pinned or animated nodes use their trigger/tween coordinates. */
export function documentBox(element: Element) {
  let x = 0, y = 0, width = 0, height = 0;
  const box = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  function measure() {
    const rect = element.getBoundingClientRect();
    x = rect.left + window.scrollX;
    y = rect.top + window.scrollY;
    box.width = width = rect.width;
    box.height = height = rect.height;
  }
  function read(scroll = window.scrollY) {
    box.left = x;
    box.right = x + width;
    box.top = y - scroll;
    box.bottom = box.top + height;
    return box;
  }
  measure();
  return { measure, read };
}
