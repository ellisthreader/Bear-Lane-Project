import React from "react";
import { Card } from "@/Components/Admin/ui";

type PanelProps = {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
};

export function Panel({ title, description, action, children }: PanelProps) {
  return (
    <Card title={title} description={description} actions={action}>
      {children}
    </Card>
  );
}
