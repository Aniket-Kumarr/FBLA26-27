import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getSupabaseServer } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        // Only the signed-in user may ask about their own account (no probing other emails).
        const session = await getServerSession(authOptions);
        const email = session?.user?.email;

        if (!email) {
            return NextResponse.json(
                { error: 'You must be signed in' },
                { status: 401 }
            );
        }

        const requestedEmail = request.nextUrl.searchParams.get('email');
        if (requestedEmail && requestedEmail.toLowerCase() !== email.toLowerCase()) {
            return NextResponse.json(
                { error: 'You can only check your own account' },
                { status: 403 }
            );
        }

        const supabase = getSupabaseServer();
        const { data: user, error } = await supabase
            .from('users')
            .select('created_at')
            .eq('email', email.toLowerCase())
            .maybeSingle();

        if (error) {
            console.error('Error checking user age:', error);
            return NextResponse.json(
                { error: 'Database error' },
                { status: 500 }
            );
        }

        if (!user) {
            return NextResponse.json(
                { isNewUser: false },
                { status: 200 }
            );
        }

        // Check if user was created within the last 10 seconds
        const createdAt = new Date(user.created_at);
        const now = new Date();
        const secondsSinceCreation = (now.getTime() - createdAt.getTime()) / 1000;
        const isNewUser = secondsSinceCreation < 10;

        return NextResponse.json(
            { isNewUser },
            { status: 200 }
        );
    } catch (error) {
        console.error('Error in check-user-age:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}

