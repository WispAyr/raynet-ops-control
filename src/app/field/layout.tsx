import { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'RAYNET Field — Operator App',
    description: 'Mobile field operations for RAYNET operators',
    viewport: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no',
};

export default function FieldLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="field-app">
            {children}
        </div>
    );
}
