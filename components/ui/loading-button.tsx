import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
        VariantProps<typeof buttonVariants> {
    asChild?: boolean;
    loading?: boolean;
}

const LoadingButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className,
            variant,
            size,
            asChild = false,
            loading,
            disabled,
            children,
            ...props
        },
        ref,
    ) => {
        if (asChild) {
            return (
                <Slot ref={ref} {...props}>
                    <>
                        {React.Children.map(
                            children as React.ReactElement<{
                                className?: string;
                                children?: React.ReactNode;
                                disabled?: boolean;
                                "aria-busy"?: boolean;
                            }>,
                            (
                                child: React.ReactElement<{
                                    className?: string;
                                    children?: React.ReactNode;
                                    disabled?: boolean;
                                    "aria-busy"?: boolean;
                                }>,
                            ) => {
                                return React.cloneElement(child, {
                                    className: cn(
                                        buttonVariants({ variant, size }),
                                        className,
                                    ),
                                    disabled: disabled || loading,
                                    "aria-busy": loading || undefined,
                                    children: (
                                        <>
                                            {loading && (
                                                <Loader2
                                                    className={cn(
                                                        "h-4 w-4 animate-spin",
                                                        children && "mr-2",
                                                    )}
                                                />
                                            )}
                                            {child.props.children}
                                        </>
                                    ),
                                });
                            },
                        )}
                    </>
                </Slot>
            );
        }

        return (
            <button
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
                disabled={disabled || loading}
                aria-busy={loading || undefined}
            >
                {loading && (
                    <Loader2
                        className={cn(
                            "h-4 w-4 animate-spin",
                            children && "mr-2",
                        )}
                    />
                )}
                {children}
            </button>
        );
    },
);
LoadingButton.displayName = "LoadingButton";

export { LoadingButton, buttonVariants };
