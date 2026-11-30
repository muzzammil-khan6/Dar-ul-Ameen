import { memo } from 'react'
import Button from '../../../../common/Button'
import { Link } from 'react-router-dom'

const HomeLink = () => {
  return (
    <Link to="/teachers">
      <Button variant="cta" size="sm" className="hidden md:flex">
        Book an Introductory Class
      </Button>
    </Link>
  )
}

export default memo(HomeLink)