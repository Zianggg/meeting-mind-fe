"use client"

import { useMemo, useState } from "react"
import { MicOff, Search, Speech, UserX } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { TablePagination } from "@/components/shared/table-pagination"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  departments,
  memberStats,
  members as initialMembers,
  pendingRoleIcon as PendingIcon,
  roleMeta,
  statusMeta,
  type Member,
  type MemberStatus,
  type WorkspaceRole,
} from "@/lib/data/members"
import { matchesSearch } from "@/lib/text"

type StatusFilter = MemberStatus | "all"

const statusTabs: { value: StatusFilter; label: string }[] = [
  { value: "all", label: `Tất cả (${memberStats.statusCounts.all})` },
  { value: "active", label: `Active (${memberStats.statusCounts.active})` },
  { value: "invited", label: `Invited (${memberStats.statusCounts.invited})` },
  { value: "disabled", label: `Vô hiệu hoá (${memberStats.statusCounts.disabled})` },
]

const filterSelectClass =
  "h-11 w-full shrink-0 rounded-xl border-transparent bg-surface-low px-3.5 font-medium text-foreground sm:w-auto"

export function MembersTable() {
  const [rows, setRows] = useState(initialMembers)
  const [query, setQuery] = useState("")
  const [role, setRole] = useState<WorkspaceRole | "all">("all")
  const [department, setDepartment] = useState("all")
  const [status, setStatus] = useState<StatusFilter>("all")
  const [editing, setEditing] = useState<Member | null>(null)
  const [draftRole, setDraftRole] = useState<WorkspaceRole>("member")

  const visible = useMemo(
    () =>
      rows.filter(
        (member) =>
          matchesSearch(query, member.person.name, member.email) &&
          (role === "all" || member.role === role) &&
          (department === "all" || member.department === department) &&
          (status === "all" || member.status === status)
      ),
    [rows, query, role, department, status]
  )
  const filtered = query !== "" || role !== "all" || department !== "all" || status !== "all"

  function openEditor(member: Member) {
    setEditing(member)
    setDraftRole(member.role)
  }

  function saveRole() {
    if (!editing) return
    setRows((current) =>
      current.map((member) =>
        member.email === editing.email ? { ...member, role: draftRole } : member
      )
    )
    toast.success("Đã cập nhật quyền", {
      description: `${editing.person.name} → ${roleMeta[draftRole].label}`,
    })
    setEditing(null)
  }

  return (
    <>
      <Card className="flex-col gap-3 p-3 sm:p-4 xl:flex-row xl:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row">
          <InputGroup className="h-11 min-w-28 flex-1 rounded-xl border-transparent bg-surface-low has-[[data-slot=input-group-control]:focus-visible]:bg-card">
            <InputGroupAddon className="pl-3.5">
              <Search className="text-outline" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Tìm thành viên"
              placeholder="Tìm theo tên, email..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="placeholder:text-outline"
            />
          </InputGroup>
          <Select value={role} onValueChange={(value) => setRole(value as WorkspaceRole | "all")}>
            <SelectTrigger aria-label="Lọc theo quyền hệ thống" className={filterSelectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả Quyền hệ thống</SelectItem>
              {(Object.keys(roleMeta) as WorkspaceRole[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {roleMeta[key].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={department} onValueChange={setDepartment}>
            <SelectTrigger aria-label="Lọc theo phòng ban" className={filterSelectClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả Phòng ban</SelectItem>
              {departments.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ToggleGroup
          type="single"
          value={status}
          onValueChange={(value) => value && setStatus(value as StatusFilter)}
          aria-label="Lọc theo trạng thái"
          spacing={0}
          className="w-full overflow-x-auto rounded-xl bg-surface-low p-1 xl:w-auto"
        >
          {statusTabs.map((tab) => (
            <ToggleGroupItem
              key={tab.value}
              value={tab.value}
              className="h-9 flex-1 rounded-lg! px-2.5 text-on-surface-variant hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-primary data-[state=on]:shadow-sm"
            >
              {tab.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Card>

      <Card className="gap-0 py-0">
        <Table className="min-w-200">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {["Thành viên", "Quyền hệ thống", "Vai trò chuyên môn", "Mẫu giọng nói AI", "Trạng thái"].map(
                (label) => (
                  <TableHead
                    key={label}
                    className="h-16 px-2.5 text-xs font-semibold tracking-wider whitespace-normal text-on-surface-variant uppercase first:pl-6"
                  >
                    {label}
                  </TableHead>
                )
              )}
              <TableHead className="w-24 pr-6">
                <span className="sr-only">Thao tác</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((member) => {
              const meta = roleMeta[member.role]
              const RoleIcon = member.status === "invited" ? PendingIcon : meta.icon
              const invited = member.status === "invited"

              return (
                <TableRow key={member.email} className="border-border/60 hover:bg-surface-low/60">
                  <TableCell className="py-3.5 pl-6 whitespace-normal">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <UserAvatar
                          person={member.person}
                          size="lg"
                          tone={invited ? "light" : undefined}
                        />
                        {member.isSelf && (
                          <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-primary ring-2 ring-card">
                            <span className="sr-only">Đang trực tuyến</span>
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-heading text-sm font-semibold">
                          {member.person.name}
                          {member.isSelf && (
                            <Badge variant="soft" className="h-4.5 rounded-sm px-1.5 text-[10px] font-bold tracking-wide">
                              BẠN
                            </Badge>
                          )}
                        </p>
                        <p className="text-[13px] text-on-surface-variant">{member.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="px-2.5">
                    <Badge
                      variant={meta.emphasis && !invited ? "secondary" : "neutral"}
                      className="h-7 gap-1.5 px-2.5 text-xs font-semibold [&>svg]:size-3.5!"
                    >
                      <RoleIcon />
                      {meta.label}
                    </Badge>
                  </TableCell>
                  <TableCell className="px-2.5 whitespace-normal">
                    <p className="text-sm font-medium">{member.title}</p>
                    <p className="text-xs text-outline">{member.department}</p>
                  </TableCell>
                  <TableCell className="px-2.5">
                    {member.voiceScore !== null ? (
                      <Badge
                        variant="secondary"
                        className="h-7 gap-1.5 bg-secondary/60 px-2.5 text-xs [&>svg]:size-3.5!"
                      >
                        <Speech />
                        Đã xác thực {member.voiceScore}%
                      </Badge>
                    ) : (
                      <Badge
                        variant="neutral"
                        className="h-7 gap-1.5 px-2.5 text-xs text-outline [&>svg]:size-3.5!"
                      >
                        <MicOff />
                        Chưa đăng ký
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="px-2.5">
                    <span className="flex items-center gap-2 text-[13px] font-medium">
                      <span className={cn("size-2 rounded-full", statusMeta[member.status].dot)} />
                      {statusMeta[member.status].label}
                    </span>
                  </TableCell>
                  <TableCell className="pr-6 text-right">
                    {member.isSelf ? null : invited ? (
                      <Button
                        variant="tonal"
                        size="sm"
                        onClick={() =>
                          toast.success("Đã gửi lại lời mời", { description: member.email })
                        }
                      >
                        Gửi lại
                      </Button>
                    ) : (
                      <Button variant="tonal" size="sm" onClick={() => openEditor(member)}>
                        Chỉnh sửa
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        {visible.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <UserX className="size-10 text-outline" />
            <p className="text-sm text-on-surface-variant">
              Không có thành viên nào khớp bộ lọc hiện tại.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 px-6 py-4 text-sm text-on-surface-variant">
          <p>
            {filtered ? (
              <>
                Tìm thấy{" "}
                <span className="font-semibold text-foreground">{visible.length}</span>{" "}
                thành viên phù hợp trên trang này
              </>
            ) : (
              <>
                Hiển thị{" "}
                <span className="font-semibold text-foreground">1 - {visible.length}</span>{" "}
                trên tổng số{" "}
                <span className="font-semibold text-foreground">{memberStats.total}</span>{" "}
                thành viên
              </>
            )}
          </p>
          <TablePagination pageCount={Math.ceil(memberStats.total / 10)} />
        </div>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="gap-5 p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">Chỉnh sửa quyền</DialogTitle>
            <DialogDescription>
              Thay đổi có hiệu lực ngay trên API, WebSocket, tải file và RAG.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="flex items-center gap-3 rounded-xl bg-surface-low p-3">
              <UserAvatar person={editing.person} size="lg" />
              <div>
                <p className="font-heading text-sm font-semibold">{editing.person.name}</p>
                <p className="text-[13px] text-on-surface-variant">{editing.email}</p>
              </div>
            </div>
          )}
          <Field>
            <FieldLabel htmlFor="edit-role">Quyền hệ thống</FieldLabel>
            <Select value={draftRole} onValueChange={(value) => setDraftRole(value as WorkspaceRole)}>
              <SelectTrigger id="edit-role" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(roleMeta) as WorkspaceRole[]).map((key) => (
                  <SelectItem key={key} value={key} disabled={key === "admin"}>
                    {roleMeta[key].label}
                    {key === "admin" && " — chỉ Owner bổ nhiệm"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              AI không bao giờ tự thay đổi quyền; mọi thay đổi đều được ghi nhật ký.
            </FieldDescription>
          </Field>
          <DialogFooter className="-mx-6 -mb-6 px-6">
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Hủy
              </Button>
            </DialogClose>
            <Button size="lg" onClick={saveRole}>
              Lưu thay đổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
