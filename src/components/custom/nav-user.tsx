"use client";

import {
  IconDotsVertical,
  IconLogout,
  IconRoute,
  IconUserCircle,
} from "@tabler/icons-react";
import { openTour } from "@/redux/api-slice/portal-tour-slice";
import { useAppDispatch } from "@/redux/hooks";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { getInitials } from "@/components/custom/customer-avatar";
import { signOut, useSession } from "next-auth/react";
import { useState, useSyncExternalStore } from "react";

export function NavUser() {
  const { isMobile, setOpenMobile } = useSidebar();
  const dispatch = useAppDispatch();
  const startTour = () => {
    // The phone's menu drawer is modal: it would sit over the tour and
    // swallow its clicks.
    if (isMobile) setOpenMobile(false);
    dispatch(openTour());
  };
  const { data: session } = useSession();
  // The server renders without a session, but the browser can already have
  // it on its first render, and that mismatch fails hydration.
  // `hydrated` is false on the server and on the browser's first render,
  // then true, so the user's initials, name and email follow right after.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const data = hydrated ? session : null;

  const [showLogoutAlert, setShowLogoutAlert] = useState(false);
  const initials = getInitials(data?.user?.name || data?.user?.email) || "U";

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem data-tour="user-menu">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                <Avatar className="h-8 w-8 grayscale">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {data?.user?.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {data?.user?.email}
                  </span>
                </div>
                <IconDotsVertical className="ml-auto size-4" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuLabel className="p-0 font-normal capitalize">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {data?.user?.name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {data?.user?.email}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {/* <DropdownMenuGroup>
                <DropdownMenuItem>
                  <IconUserCircle />
                  Account
                </DropdownMenuItem>
              </DropdownMenuGroup> */}
              <DropdownMenuItem onSelect={startTour}>
                <IconRoute />
                Take the Portal Tour
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setShowLogoutAlert(true)}>
                <IconLogout />
                Log Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      {/* Logout Alert Dialog */}
      <AlertDialog open={showLogoutAlert} onOpenChange={setShowLogoutAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are You Absolutely Sure?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to sign out? You will need to log in again
              to access the dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                signOut({ callbackUrl: "/login" });
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
