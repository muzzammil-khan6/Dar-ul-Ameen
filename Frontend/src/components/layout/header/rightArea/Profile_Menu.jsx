import { useEffect, useRef, useState } from 'react'
import ProfilePic from './profile&menu/profilePic/ProfilePic';
import ProfileName from './profile&menu/profileName/ProfileName';
import Menu from './profile&menu/menu/menu';

const Profile_Menu = () => {

  const [profileOpen, setProfileOpen] = useState(false);

  const profileDropdownRef = useRef(null);
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [profileOpen]);
    
  return (
    <div className="relative flex items-center gap-2" ref={profileDropdownRef}>
      <ProfilePic profileOpen={profileOpen} setProfileOpen={setProfileOpen}/>
      <ProfileName/>
        
      {profileOpen && (
        <Menu setProfileOpen={setProfileOpen}/>
      )}
    </div> 
  )
}

export default Profile_Menu