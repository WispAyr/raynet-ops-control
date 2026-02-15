import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

export async function POST(req: NextRequest) {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const caption = formData.get('caption') as string || '';
    const eventId = formData.get('event_id') as string || '';
    const fromCallsign = formData.get('from_callsign') as string || 'FIELD';

    if (!file) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    await mkdir(UPLOAD_DIR, { recursive: true });

    const ext = file.name.split('.').pop() || 'jpg';
    const filename = `${uuidv4()}.${ext}`;
    const filepath = path.join(UPLOAD_DIR, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filepath, buffer);

    const url = `/uploads/${filename}`;
    const isVideo = file.type.startsWith('video/');

    return NextResponse.json({
        url,
        filename,
        caption,
        event_id: eventId,
        from_callsign: fromCallsign,
        type: isVideo ? 'video' : 'image',
        size: buffer.length,
        created_at: new Date().toISOString(),
    }, { status: 201 });
}
