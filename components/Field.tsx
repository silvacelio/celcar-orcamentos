"use client";

import type { ReactNode } from "react";

interface FieldProps {
  label: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  htmlFor?: string;
  children: ReactNode;
}

export function Field({ label, optional, hint, className, htmlFor, children }: FieldProps) {
  return (
    <div className={`field ${className ?? ""}`}>
      <label className="field-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {optional ? <span className="opt">— opcional</span> : null}
      </label>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}
