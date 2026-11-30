import { MessageSquare } from 'lucide-react';
import { memo } from 'react'
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

const MessageButton = () => {

  const chats = useSelector((state) => state.chat?.chats);
  const totalUnread = Array.isArray(chats)
    ? chats.reduce((acc, c) => acc + (c?.unreadCount || 0), 0)
    : 0;
  
  return (
    <Link
      to="/chat"
      className="relative p-2 text-muted hover:text-charcoal hover:bg-sage/40 roundedtransition-colors"
      title="1v1 Chat / Messenger"
    >
      <MessageSquare className="w-5 h-5 text-charcoal" />
      {totalUnread > 0 && (
        <span className="absolute top-1 right-1 w-4 h-4 bg-primary text-white text-[10px] font-b rounded-full flex items-center justify-center shadow-xs">
          {totalUnread > 9 ? "9+" : totalUnread}
        </span>
      )}
    </Link>
  )
}

export default memo(MessageButton)