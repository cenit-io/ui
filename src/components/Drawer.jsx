import { CircularProgress, Drawer } from "@mui/material";
import React from "react";
import UserCard from "./UserCard";
import { useMainContext } from "../layout/MainContext";

const AdminDrawer = ({ children, open, onClose }) => {

  const [mainContextState] = useMainContext();

  const { idToken } = mainContextState;

  if (!idToken) return <CircularProgress />;

  return <Drawer
    open={open}
    onClose={onClose}
    anchor='right'
    slotProps={{
      paper: { sx: { width: 280, maxWidth: '100vw', bgcolor: 'background.default' } },
      backdrop: { sx: { backdropFilter: 'blur(3px)', bgcolor: 'rgba(23, 37, 29, 0.28)' } },
    }}>
    <UserCard idToken={idToken} onClose={onClose} />
    {children}
  </Drawer>
};

export default AdminDrawer;
