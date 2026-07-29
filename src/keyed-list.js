export function reconcileKeyedList({
  container,
  items,
  getKey,
  createElement,
  updateElement,
}) {
  const existing = new Map(
    [...container.children].map((element) => [element.dataset.key, element]),
  );
  const orderedElements = [];

  items.forEach((item, index) => {
    const key = String(getKey(item));
    const element = existing.get(key) ?? createElement(item);
    element.dataset.key = key;
    updateElement(element, item, index);
    existing.delete(key);
    orderedElements.push(element);
  });

  existing.forEach((element) => element.remove());
  orderedElements.forEach((element) => container.append(element));

  return orderedElements;
}
