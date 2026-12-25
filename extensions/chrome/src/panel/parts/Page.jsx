import css from './Page.module.css';

/** What the sheet shows. A page that belongs to a tab is named by it, and any other one needs a label. */
export function Page({ as: Tag = 'div', tab, label, className = '', children, ...rest }) {
  const names = tab
    ? { role: 'tabpanel', id: `page-${tab}`, 'aria-labelledby': `tab-${tab}` }
    : { 'aria-label': label };
  return (
    <Tag className={`${css.page} ${className}`.trim()} {...names} {...rest}>
      {children}
    </Tag>
  );
}
