const ADDRESS_MANUAL = "__manual__";
function addressState(candidates, mapping) {
  const list = candidates || [];
  const options = [{ value: "", kind: "none" }, ...list.map((c) => ({ value: c.address, kind: c.type })), { value: ADDRESS_MANUAL, kind: "manual" }];
  const manualMode = mapping !== "" && !list.some((c) => c.address === mapping);
  return { options, manualMode, empty: list.length === 0 };
}
export {
  ADDRESS_MANUAL,
  addressState
};
