// Display helpers shared by the Sales client / contact screens.

// "MEM-0012" -> "0012": the MEM- prefix is noise in a column that is already "Code".
export const stripMem = (code) => String(code ?? "").replace(/^MEM-/i, "");

// A contact's name as people say it: no "Mr." / "Ms." in front.
export const contactName = (c) => [c?.firstName, c?.lastName].filter(Boolean).join(" ").trim();

const digits = (v) => String(v ?? "").replace(/\D/g, "");

// Phone numbers are stored as { countryCode: "+91", phone: "+91 98765 43210" } in
// some records and { countryCode: "+91", phone: "9876543210" } in others, so
// printing both showed the code twice ("+91 +91 98765…"). Show the code once.
export const formatPhone = (countryCode, phone) => {
  const raw = String(phone ?? "").trim();
  if (!raw) return "";
  const codeDigits = digits(countryCode);
  if (!codeDigits) return raw;
  const code = `+${codeDigits}`;

  // The code at the very start of the number, allowing separators between its
  // digits ("+91", "91", "+ 9 1", "+91-").
  const leadingCode = new RegExp(`^\\+?\\s*${codeDigits.split("").join("[\\s\\-.()]*")}`);
  const nationalDigits = digits(raw).length - codeDigits.length;

  if (raw.startsWith("+")) {
    if (!leadingCode.test(raw)) return raw; // another country's number: show as entered
  } else if (!(leadingCode.test(raw) && digits(raw).length >= 11 && nationalDigits >= 7)) {
    // No "+": a leading "91" is only the country code when the whole thing is too
    // long to be a national number (11+ digits). "9123456789" is just a number.
    return `${code} ${raw}`;
  }
  const rest = raw.replace(leadingCode, "").replace(/^[\s\-.()]+/, "");
  return rest ? `${code} ${rest}` : code;
};
