"use client";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Snackbar,
} from "@mui/material";
import type { AlertColor } from "@mui/material";
import type { ReactNode } from "react";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  pending = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onCancel}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
      fullWidth
      maxWidth="xs"
      sx={{
        "& .MuiDialog-paper": {
          backgroundColor: "var(--card)",
          color: "var(--foreground)",
          border: "1px solid var(--border)",
        },
      }}
    >
      <DialogTitle id="confirm-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText
          id="confirm-dialog-description"
          sx={{ color: "var(--secondary-text)" }}
        >
          {description}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button
          onClick={onCancel}
          disabled={pending}
          sx={{
            color: "var(--secondary-text)",
            "&:hover": { backgroundColor: "var(--secondary)" },
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          disabled={pending}
          variant="contained"
          sx={{
            backgroundColor: "var(--error)",
            color: "var(--background)",
            "&:hover": {
              backgroundColor: "color-mix(in srgb, var(--error) 85%, var(--foreground))",
            },
          }}
        >
          {pending ? "Deleting..." : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function FeedbackSnackbar({
  open,
  message,
  severity,
  onClose,
}: {
  open: boolean;
  message: string;
  severity: AlertColor;
  onClose: () => void;
}) {
  return (
    <Snackbar
      open={open}
      autoHideDuration={5000}
      onClose={(_, reason) => {
        if (reason !== "clickaway") onClose();
      }}
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
    >
      <Alert
        onClose={onClose}
        severity={severity}
        variant="filled"
        sx={{
          width: "100%",
          backgroundColor:
            severity === "success"
              ? "var(--success)"
              : severity === "error"
                ? "var(--error)"
                : severity === "warning"
                  ? "var(--accent)"
                  : "var(--primary)",
          color:
            severity === "success" || severity === "error"
              ? "var(--background)"
              : "var(--on-primary)",
          "& .MuiAlert-icon, & .MuiAlert-action": { color: "inherit" },
        }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}
