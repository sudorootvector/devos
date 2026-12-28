import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card empty-state">
      <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--bg-hover)', display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
        {icon}
      </div>
      <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text)' }}>{title}</div>
      <div style={{ maxWidth: 420, fontSize: 13 }}>{description}</div>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
