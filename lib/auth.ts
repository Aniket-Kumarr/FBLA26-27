import type { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getSupabaseServer } from '@/lib/supabase-server';
import bcrypt from 'bcryptjs';

/**
 * Adds a first-time Google user to the users table. Someone who is already there
 * is left exactly as they are, so a password they made earlier keeps working.
 * A database problem is logged but never locks the person out: the session does
 * not need the database, and the row is added the next time they sign in.
 */
async function saveGoogleUser(email: string, name: string, googleId: string) {
  try {
    const supabase = getSupabaseServer();
    const { data: existing, error: lookupError } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return;

    const { error: insertError } = await supabase
      .from('users')
      .insert([{ email, name, provider: 'google', provider_id: googleId, password_hash: null }]);
    // 23505 = the email is already in the table, which is fine
    if (insertError && insertError.code !== '23505') throw insertError;
  } catch (error) {
    console.error('Google user not saved, signing them in anyway:', error);
  }
}

/**
 * NextAuth configuration, shared by the auth route and by any API route that
 * needs to know who is signed in (via getServerSession(authOptions)).
 */
export const authOptions: NextAuthOptions = {
  providers: [
    // Only enable Google OAuth if credentials are provided
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [
      GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        authorization: {
          params: {
            prompt: "consent",
            access_type: "offline",
            response_type: "code"
          }
        }
      })
    ] : []),
    CredentialsProvider({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        try {
          const supabase = getSupabaseServer();
          const { data, error } = await supabase
            .from('users')
            .select('id, email, name, password_hash, provider')
            .eq('email', credentials.email.toLowerCase())
            .maybeSingle();
          
          if (error) {
            console.error('Error fetching user for auth:', error);
            return null;
          }

          if (!data || data.provider !== 'email' || !data.password_hash) return null;
          const ok = await bcrypt.compare(credentials.password, data.password_hash);
          if (!ok) return null;
          return { id: data.id, email: data.email, name: data.name };
        } catch (error) {
          console.error('Error in authorize:', error);
          return null;
        }
      },
    }),
  ],
  secret: process.env.NEXTAUTH_SECRET,
  callbacks: {
    /**
     * Google has already proved who this person is, so their email always opens
     * their account, even if it was first made with a password. That proof only
     * counts when Google itself has confirmed the address.
     */
    async signIn({ user, account, profile }) {
      if (account?.provider !== 'google') return true;

      const emailVerified = (profile as { email_verified?: boolean } | undefined)?.email_verified === true;
      if (!user.email || !emailVerified) return '/signin?error=EmailNotVerified';

      await saveGoogleUser(user.email.toLowerCase(), user.name ?? '', account.providerAccountId);
      return true;
    },
    async jwt({ token, user, account, trigger }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        // Store a flag if this is a Google OAuth sign-in
        if (account?.provider === 'google') {
          token.isGoogleAuth = true;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
      }
      return session;
    },
    /** Where to go after signing in or out. Never leaves our own site. */
    async redirect({ url, baseUrl }) {
      const target = url.startsWith('/') ? `${baseUrl}${url}` : url;
      if (target !== baseUrl && !target.startsWith(`${baseUrl}/`)) return `${baseUrl}/dashboard`;
      // someone who just signed in does not need the sign-up form
      if (target.includes('/get-started') && !target.includes('error')) return `${baseUrl}/dashboard`;
      if (target.includes('/api/auth/error')) return `${baseUrl}/signin?error=AccessDenied`;
      return target;
    },
  },
  pages: { 
    signIn: '/signin',
    error: '/api/auth/error',
  },
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
};
