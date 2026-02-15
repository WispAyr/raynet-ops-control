import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import StatusBar from '@/components/StatusBar';

export default function AppLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="app-shell">
            <Sidebar />
            <Header />
            <main className="app-main">
                {children}
            </main>
            <StatusBar />
        </div>
    );
}
