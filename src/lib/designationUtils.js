const PM_DESIGNATIONS = new Set([
  'pm',
  'sr. pm',
  'sr pm',
  'co-ordinator',
  'coordinator',
  'sr. coordinator',
  'sr coordinator',
  'sr. co-ordinator',
  'sr co-ordinator',
]);

export const isPmDesignation = (value) =>
  PM_DESIGNATIONS.has(String(value || '').trim().toLowerCase().replace(/\s+/g, ' '));

/**
 * When a PM/Coordinator designation is chosen, resolves the matching
 * "Project Management" department name from loaded masters (or defaults to
 * "Project Management"). Returns null when no auto-selection applies.
 */
export const resolveDepartmentForDesignation = (designation, departments = []) => {
  if (!isPmDesignation(designation)) return null;
  const matched = departments.find(
    (d) => String(d?.name || '').trim().toLowerCase() === 'project management'
  );
  return matched?.name || 'Project Management';
};
