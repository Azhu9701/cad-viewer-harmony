-- SQLite v1. Binary data and metadata commit together.
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value BLOB NOT NULL
);
INSERT OR IGNORE INTO settings VALUES ('share_key', randomblob(32));
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL,
    salt BLOB NOT NULL, password_hash BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS limits (
    user_id TEXT PRIMARY KEY REFERENCES users,
    space_bytes INTEGER NOT NULL, projects INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    digest BLOB PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users,
    expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY, name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS members (
    workspace TEXT NOT NULL REFERENCES workspaces, user_id TEXT NOT NULL REFERENCES users,
    role TEXT NOT NULL CHECK(role IN ('owner', 'editor', 'commenter', 'viewer')),
    PRIMARY KEY(workspace, user_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS sole_owner ON members(workspace) WHERE role='owner';
CREATE INDEX IF NOT EXISTS by_user ON members(user_id);
CREATE TABLE IF NOT EXISTS folders (
    id TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces,
    parent TEXT, name TEXT NOT NULL, name_key TEXT NOT NULL,
    UNIQUE(workspace, id), FOREIGN KEY(workspace, parent) REFERENCES folders(workspace, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS folder_names ON folders(workspace, coalesce(parent,''), name_key);
CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces,
    folder TEXT, name TEXT NOT NULL, name_key TEXT NOT NULL,
    version INTEGER NOT NULL CHECK(version >= 1),
    FOREIGN KEY(workspace, folder) REFERENCES folders(workspace, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS file_names ON files(workspace, coalesce(folder,''), name_key);
-- Additive table keeps existing v1 installations readable, with no BLOB rewrites.
CREATE TABLE IF NOT EXISTS file_archives (
    file TEXT PRIMARY KEY REFERENCES files, actor TEXT NOT NULL REFERENCES users,
    created INTEGER NOT NULL
);
-- Keep rowid for sqlite3.blobopen. Objects are immutable and never addressed by public hash.
CREATE TABLE IF NOT EXISTS objects (
    sha256 TEXT PRIMARY KEY, size INTEGER NOT NULL, content BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS versions (
    file TEXT NOT NULL REFERENCES files, version INTEGER NOT NULL,
    sha256 TEXT NOT NULL REFERENCES objects, author TEXT NOT NULL REFERENCES users,
    created INTEGER NOT NULL, restored_from INTEGER, PRIMARY KEY(file, version),
    FOREIGN KEY(file, restored_from) REFERENCES versions(file, version)
);
CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY, file TEXT NOT NULL, version INTEGER NOT NULL,
    author TEXT NOT NULL REFERENCES users, body TEXT NOT NULL, anchor TEXT NOT NULL,
    created INTEGER NOT NULL, archived INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(file, version) REFERENCES versions(file, version)
);
CREATE INDEX IF NOT EXISTS comments_by_file ON comments(file);
CREATE TABLE IF NOT EXISTS replies (
    id TEXT PRIMARY KEY, comment TEXT NOT NULL REFERENCES comments,
    author TEXT NOT NULL REFERENCES users, body TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS replies_by_comment ON replies(comment);
CREATE TABLE IF NOT EXISTS shares (
    id TEXT PRIMARY KEY, file TEXT NOT NULL, version INTEGER NOT NULL,
    author TEXT NOT NULL REFERENCES users, expires INTEGER NOT NULL, revoked INTEGER,
    salt BLOB, password_hash BLOB, max_uses INTEGER NOT NULL, uses INTEGER NOT NULL DEFAULT 0,
    allow_download INTEGER NOT NULL, show_name INTEGER NOT NULL, show_comments INTEGER NOT NULL,
    FOREIGN KEY(file, version) REFERENCES versions(file, version)
);
CREATE INDEX IF NOT EXISTS shares_by_file ON shares(file);
CREATE TABLE IF NOT EXISTS messages (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
    workspace TEXT NOT NULL REFERENCES workspaces,
    author TEXT NOT NULL REFERENCES users, body TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_by_workspace ON messages(workspace);
CREATE TABLE IF NOT EXISTS approvals (
    id TEXT PRIMARY KEY, file TEXT NOT NULL, version INTEGER NOT NULL,
    requester TEXT NOT NULL REFERENCES users, assignee TEXT NOT NULL REFERENCES users,
    state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected','cancelled')),
    FOREIGN KEY(file, version) REFERENCES versions(file, version)
);
CREATE INDEX IF NOT EXISTS approvals_by_file ON approvals(file);
CREATE TABLE IF NOT EXISTS approval_events (
    approval TEXT NOT NULL REFERENCES approvals, author TEXT NOT NULL REFERENCES users,
    action TEXT NOT NULL, note TEXT NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS approval_history ON approval_events(approval);
CREATE TABLE IF NOT EXISTS distributions (
    id TEXT PRIMARY KEY, file TEXT NOT NULL, version INTEGER NOT NULL,
    sender TEXT NOT NULL REFERENCES users, recipient TEXT NOT NULL REFERENCES users,
    expires INTEGER NOT NULL, claimed INTEGER, revoked INTEGER,
    FOREIGN KEY(file, version) REFERENCES versions(file, version)
);
CREATE INDEX IF NOT EXISTS received ON distributions(recipient);
CREATE INDEX IF NOT EXISTS sent_by_file ON distributions(file);
CREATE TABLE IF NOT EXISTS changes (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, workspace TEXT NOT NULL REFERENCES workspaces,
    kind TEXT NOT NULL, id TEXT NOT NULL, file TEXT, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS changes_by_workspace ON changes(workspace, seq);
CREATE TABLE IF NOT EXISTS activity (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, workspace TEXT NOT NULL REFERENCES workspaces,
    actor TEXT REFERENCES users, action TEXT NOT NULL, target TEXT, file TEXT, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_by_workspace ON activity(workspace, seq);
CREATE TABLE IF NOT EXISTS requests (
    user_id TEXT NOT NULL REFERENCES users, request_key TEXT NOT NULL,
    fingerprint BLOB NOT NULL, result TEXT NOT NULL, PRIMARY KEY(user_id, request_key)
);
-- New capabilities use additive tables. The existing revision and share rows stay immutable.
CREATE TABLE IF NOT EXISTS upload_sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users,
    workspace TEXT NOT NULL REFERENCES workspaces, file TEXT REFERENCES files,
    folder TEXT REFERENCES folders, name TEXT NOT NULL, base INTEGER,
    size INTEGER NOT NULL, sha256 TEXT NOT NULL, chunk_size INTEGER NOT NULL,
    expires INTEGER NOT NULL, result TEXT
);
CREATE INDEX IF NOT EXISTS uploads_by_owner ON upload_sessions(workspace,user_id,expires);
CREATE INDEX IF NOT EXISTS uploads_by_expiry ON upload_sessions(expires);
CREATE TABLE IF NOT EXISTS upload_chunks (
    upload TEXT NOT NULL REFERENCES upload_sessions ON DELETE CASCADE,
    part INTEGER NOT NULL, sha256 TEXT NOT NULL, content BLOB NOT NULL,
    PRIMARY KEY(upload,part)
);
CREATE TABLE IF NOT EXISTS raster_previews (
    id TEXT PRIMARY KEY, file TEXT NOT NULL, version INTEGER NOT NULL,
    author TEXT NOT NULL REFERENCES users, width INTEGER NOT NULL, height INTEGER NOT NULL,
    png BLOB NOT NULL, created INTEGER NOT NULL,
    FOREIGN KEY(file,version) REFERENCES versions(file,version)
);
CREATE INDEX IF NOT EXISTS preview_owner ON raster_previews(author,file,version);
CREATE TABLE IF NOT EXISTS share_rasters (
    share TEXT PRIMARY KEY REFERENCES shares, preview TEXT NOT NULL REFERENCES raster_previews
);
CREATE TABLE IF NOT EXISTS projects (
    workspace TEXT PRIMARY KEY REFERENCES workspaces, description TEXT NOT NULL,
    status TEXT NOT NULL, revision INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trash_batches (
    id TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces,
    actor TEXT NOT NULL REFERENCES users, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS trash_files (
    file TEXT PRIMARY KEY REFERENCES files, batch TEXT NOT NULL REFERENCES trash_batches ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS trash_folders (
    folder TEXT PRIMARY KEY REFERENCES folders, batch TEXT NOT NULL REFERENCES trash_batches ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS trash_by_workspace ON trash_batches(workspace);
CREATE INDEX IF NOT EXISTS files_by_batch ON trash_files(batch);
CREATE INDEX IF NOT EXISTS folders_by_batch ON trash_folders(batch);
CREATE TABLE IF NOT EXISTS favorites (
    user_id TEXT NOT NULL REFERENCES users, file TEXT NOT NULL REFERENCES files,
    created INTEGER NOT NULL, PRIMARY KEY(user_id, file)
);
CREATE TABLE IF NOT EXISTS contacts (
    user_id TEXT NOT NULL REFERENCES users, peer TEXT NOT NULL REFERENCES users,
    remark TEXT NOT NULL, PRIMARY KEY(user_id, peer)
);
CREATE INDEX IF NOT EXISTS personal_history ON activity(actor,action,file,seq);
-- A later project rename must not put a new filename on an existing public link.
CREATE TABLE IF NOT EXISTS share_names (
    share TEXT PRIMARY KEY REFERENCES shares, name TEXT NOT NULL
);
INSERT OR IGNORE INTO share_names(share,name)
    SELECT s.id,f.name FROM shares s JOIN files f ON f.id=s.file WHERE s.show_name=1;
PRAGMA user_version=1;
COMMIT;
