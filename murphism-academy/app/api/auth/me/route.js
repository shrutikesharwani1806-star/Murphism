import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { cookies } from 'next/headers';

// GET /api/auth/me — returns current user from database verifying token
export async function GET(req) {
  const cookieStore = await cookies();
  const token = cookieStore.get('murphism_token')?.value;
  if (!token) {
    return NextResponse.json({ success: false, user: null });
  }
  const payload = await verifyToken(token);
  if (!payload) {
    return NextResponse.json({ success: false, user: null });
  }

  try {
    await connectDB();
    const dbUser = await User.findById(payload.id).select('email name isAdmin').lean();
    if (!dbUser) {
      return NextResponse.json({ success: false, user: null });
    }
    return NextResponse.json({
      success: true,
      user: {
        id: dbUser._id.toString(),
        email: dbUser.email,
        name: dbUser.name,
        isAdmin: dbUser.isAdmin
      }
    });
  } catch (err) {
    console.error('Error fetching me:', err);
    return NextResponse.json({ success: false, user: null });
  }
}
