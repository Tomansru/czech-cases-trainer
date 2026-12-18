/** Buttons: <Button>, <ButtonLink> (router link styled as a button), <IconButton>, <Kbd>. */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'danger';

export interface ButtonStyleProps {
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  block?: boolean;
  /** leading icon */
  icon?: IconName;
  /** keyboard hint shown on devices with a fine pointer, e.g. "Enter" */
  kbd?: string;
}

export function buttonClass({ variant = 'default', size = 'md', block }: ButtonStyleProps, extra?: string): string {
  return [
    'btn',
    variant !== 'default' ? `btn-${variant}` : '',
    size === 'lg' ? 'btn-lg' : '',
    block ? 'btn-block' : '',
    extra ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

function Inner({ icon, kbd, children }: { icon?: IconName; kbd?: string; children?: ReactNode }) {
  return (
    <>
      {icon && <Icon name={icon} />}
      {children}
      {kbd && <Kbd>{kbd}</Kbd>}
    </>
  );
}

export type ButtonProps = ButtonStyleProps & ButtonHTMLAttributes<HTMLButtonElement>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, block, icon, kbd, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass({ variant, size, block }, className)} {...rest}>
      <Inner icon={icon} kbd={kbd}>{children}</Inner>
    </button>
  );
});

export type ButtonLinkProps = ButtonStyleProps & LinkProps & { disabled?: boolean };

/** A router link that looks like a button. `disabled` renders aria-disabled and blocks navigation. */
export function ButtonLink({ variant, size, block, icon, kbd, className, children, disabled, onClick, ...rest }: ButtonLinkProps) {
  return (
    <Link
      className={buttonClass({ variant, size, block }, className)}
      aria-disabled={disabled || undefined}
      onClick={(e) => {
        if (disabled) e.preventDefault();
        else onClick?.(e);
      }}
      {...rest}
    >
      <Inner icon={icon} kbd={kbd}>{children as ReactNode}</Inner>
    </Link>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** required accessible name */
  label: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, className, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={['icon-btn', className ?? ''].join(' ').trim()} aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
});

/** Keyboard hint; visible only with `hover: hover` and `pointer: fine`. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd>{children}</kbd>;
}
