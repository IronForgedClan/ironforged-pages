/** Placeholder rows shown on the staff Users page while the user list loads. */
export function UsersTableSkeleton() {
  return (
    <div className="overflow-x-auto border border-[#2a221c]">
      <table className="staff-table min-w-[42rem]">
        <thead>
          <tr>
            <th className="w-10" />
            <th>User</th>
            <th className="hidden px-3 py-2 sm:table-cell">Discord ID</th>
            <th className="hidden px-3 py-2 md:table-cell">RSN</th>
            <th className="px-3 py-2">Roles</th>
            <th className="px-3 py-2">Status</th>
            <th className="w-12 px-3 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[#2f2420]">
          {Array.from({ length: 8 }).map((_, index) => (
            <tr key={`skeleton-${index}`} className="animate-pulse">
              <td className="px-3 py-3">
                <div className="h-4 w-4 rounded bg-[#2a1c17]" />
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#2a1c17]" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-28 rounded bg-[#2a1c17]" />
                    <div className="h-3 w-20 rounded bg-[#221814]" />
                  </div>
                </div>
              </td>
              <td className="hidden px-3 py-3 sm:table-cell">
                <div className="h-3 w-32 rounded bg-[#2a1c17]" />
              </td>
              <td className="hidden px-3 py-3 md:table-cell">
                <div className="h-3 w-20 rounded bg-[#2a1c17]" />
              </td>
              <td className="px-3 py-3">
                <div className="h-5 w-24 rounded bg-[#2a1c17]" />
              </td>
              <td className="px-3 py-3">
                <div className="h-5 w-16 rounded bg-[#2a1c17]" />
              </td>
              <td className="px-3 py-3">
                <div className="ml-auto h-7 w-7 rounded bg-[#2a1c17]" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
