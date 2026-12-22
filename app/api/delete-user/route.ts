import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getSupabaseServer } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/**
 * Deletes the signed-in user's own account. The email always comes from the
 * session, never from the request, so nobody can delete someone else's account.
 * An ?email= parameter is still accepted from older callers but must match.
 */
export async function DELETE(request: NextRequest) {
    try {
        const session = await getServerSession(authOptions);
        const sessionEmail = session?.user?.email?.toLowerCase();

        if (!sessionEmail) {
            return NextResponse.json(
                { error: 'You must be signed in to delete an account' },
                { status: 401 }
            );
        }

        const requestedEmail = request.nextUrl.searchParams.get('email');
        if (requestedEmail && requestedEmail.toLowerCase() !== sessionEmail) {
            return NextResponse.json(
                { error: 'You can only delete your own account' },
                { status: 403 }
            );
        }

        const supabase = getSupabaseServer();
        const { error } = await supabase
            .from('users')
            .delete()
            .eq('email', sessionEmail);

        if (error) {
            console.error('Error deleting user:', error);
            return NextResponse.json(
                { error: 'Database error' },
                { status: 500 }
            );
        }

        return NextResponse.json(
            { message: 'User deleted successfully' },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error in delete-user:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
